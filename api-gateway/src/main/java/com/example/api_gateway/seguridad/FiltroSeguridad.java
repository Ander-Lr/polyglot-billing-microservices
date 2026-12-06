package com.example.api_gateway.seguridad;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;

import reactor.core.publisher.Mono;

/**
 * Primer filtro por el que pasa toda solicitud al API Gateway. En orden aplica:
 *  1. Encabezados de seguridad HTTP en todas las respuestas.
 *  2. Rechazo de rutas con secuencias sospechosas (//, ../, %2F...).
 *  3. Política CORS: solo los orígenes permitidos pueden usar la API desde un navegador.
 *  4. Limitación de solicitudes por IP (más estricta en el inicio de sesión).
 *  5. Autenticación con JWT en todo /api/** salvo el login.
 *  6. Autorización por rol (RBAC) según ReglasAcceso.
 *  7. Auditoría de accesos denegados y de operaciones que modifican datos.
 */
@Component
public class FiltroSeguridad implements WebFilter, Ordered {

    public static final String ATRIBUTO_SESION = "seguridad.sesion";
    private static final String RUTA_LOGIN = "/api/auth/login";
    private static final Set<String> ESCRITURA = Set.of("POST", "PUT", "PATCH", "DELETE");

    private final TokenJwt tokenJwt;
    private final Auditoria auditoria;
    private final IpCliente ipCliente;
    private final Set<String> origenesPermitidos;
    private final LimitadorSolicitudes limiteGeneral;
    private final LimitadorSolicitudes limiteLogin;

    public FiltroSeguridad(
            TokenJwt tokenJwt,
            Auditoria auditoria,
            IpCliente ipCliente,
            @Value("${seguridad.cors.origenes:}") String origenes,
            @Value("${seguridad.limite.general:100}") int limiteGeneral,
            @Value("${seguridad.limite.login:5}") int limiteLogin,
            @Value("${seguridad.limite.ventana-segundos:60}") long ventana) {
        this.tokenJwt = tokenJwt;
        this.auditoria = auditoria;
        this.ipCliente = ipCliente;
        this.origenesPermitidos = Arrays.stream(origenes.split(","))
                .map(String::trim).filter(o -> !o.isEmpty()).collect(Collectors.toUnmodifiableSet());
        this.limiteGeneral = new LimitadorSolicitudes(limiteGeneral, ventana, Clock.systemUTC());
        this.limiteLogin = new LimitadorSolicitudes(limiteLogin, ventana, Clock.systemUTC());
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 10;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        ServerHttpResponse response = exchange.getResponse();
        String metodo = request.getMethod().name();
        String ruta = request.getPath().value();
        String ip = ipCliente.de(request);
        Solicitud solicitud = new Solicitud(exchange, metodo, ruta, ip);

        // 1. Encabezados de seguridad: se agregan justo antes de enviar la respuesta,
        //    después de copiar los encabezados que devuelve el microservicio
        response.beforeCommit(() -> {
            agregarEncabezadosSeguridad(response, ruta);
            return Mono.empty();
        });

        // 2. Rutas manipuladas para intentar saltarse las reglas de acceso
        if (rutaSospechosa(ruta)) {
            return rechazar(solicitud, HttpStatus.BAD_REQUEST, "RUTA_SOSPECHOSA", null, "Solicitud inválida", "La ruta solicitada no es válida");
        }

        // 3. CORS
        String origen = request.getHeaders().getFirst("Origin");
        if (origen != null) {
            if (!origenesPermitidos.contains(origen)) {
                return rechazar(solicitud, HttpStatus.FORBIDDEN, "ORIGEN_NO_PERMITIDO", null, "Prohibido",
                        "El origen " + origen + " no está autorizado para consumir la API");
            }
            response.getHeaders().set("Access-Control-Allow-Origin", origen);
            response.getHeaders().add("Vary", "Origin");
            response.getHeaders().set("Access-Control-Expose-Headers", "X-RateLimit-Limit, X-RateLimit-Remaining, Retry-After");
            if ("OPTIONS".equals(metodo) && request.getHeaders().getFirst("Access-Control-Request-Method") != null) {
                response.getHeaders().set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
                response.getHeaders().set("Access-Control-Allow-Headers", "Authorization, Content-Type");
                response.getHeaders().set("Access-Control-Max-Age", "3600");
                response.setStatusCode(HttpStatus.NO_CONTENT);
                return response.setComplete();
            }
        }

        // 4. Limitación de solicitudes
        if (ruta.equals("/api") || ruta.startsWith("/api/")) {
            boolean esLogin = RUTA_LOGIN.equals(ruta);
            LimitadorSolicitudes limitador = esLogin ? limiteLogin : limiteGeneral;
            LimitadorSolicitudes.Resultado cuota = limitador.consumir((esLogin ? "login:" : "api:") + ip);
            response.getHeaders().set("X-RateLimit-Limit", String.valueOf(limitador.limite()));
            response.getHeaders().set("X-RateLimit-Remaining", String.valueOf(cuota.restantes()));
            if (!cuota.permitido()) {
                response.getHeaders().set("Retry-After", String.valueOf(cuota.reintentarEnSegundos()));
                return rechazar(solicitud, HttpStatus.TOO_MANY_REQUESTS, "LIMITE_EXCEDIDO", null, "Demasiadas solicitudes",
                        "Superó el límite de " + limitador.limite() + " solicitudes; intente en " + cuota.reintentarEnSegundos() + " s");
            }
        }

        if (ReglasAcceso.esPublica(metodo, ruta)) {
            return chain.filter(exchange);
        }

        // 5. Autenticación
        String autorizacion = request.getHeaders().getFirst("Authorization");
        if (autorizacion == null || !autorizacion.regionMatches(true, 0, "Bearer ", 0, 7)) {
            response.getHeaders().set("WWW-Authenticate", "Bearer");
            return rechazar(solicitud, HttpStatus.UNAUTHORIZED, "TOKEN_AUSENTE", null, "No autorizado",
                    "Debe iniciar sesión y enviar el token en el encabezado Authorization: Bearer <token>");
        }
        TokenJwt.Sesion sesion;
        try {
            sesion = tokenJwt.verificar(autorizacion.substring(7).trim());
        } catch (TokenJwt.TokenInvalidoException e) {
            response.getHeaders().set("WWW-Authenticate", "Bearer error=\"invalid_token\"");
            return rechazar(solicitud, HttpStatus.UNAUTHORIZED, "TOKEN_INVALIDO", null, "No autorizado",
                    "Token inválido: " + e.getMessage());
        }

        // 6. Autorización por rol
        Set<String> permitidos = ReglasAcceso.rolesPermitidos(metodo, ruta);
        if (!permitidos.contains(sesion.rol())) {
            return rechazar(solicitud, HttpStatus.FORBIDDEN, "ACCESO_DENEGADO", sesion.usuario(), "Prohibido",
                    "El rol " + sesion.rol() + " no tiene permiso para " + metodo + " " + ruta);
        }
        exchange.getAttributes().put(ATRIBUTO_SESION, sesion);

        // 7. Auditoría de las operaciones que modifican datos, con el resultado final
        if (ESCRITURA.contains(metodo)) {
            return chain.filter(exchange).doFinally(senal -> {
                HttpStatusCode estado = response.getStatusCode();
                auditoria.registrar("OPERACION", ip, sesion.usuario(), metodo, ruta,
                        estado == null ? 200 : estado.value(), "rol=" + sesion.rol());
            });
        }
        return chain.filter(exchange);
    }

    static boolean rutaSospechosa(String ruta) {
        String minusculas = ruta.toLowerCase();
        return ruta.contains("//") || ruta.contains("\\") || ruta.contains("/../") || ruta.endsWith("/..")
                || ruta.contains("/./") || ruta.endsWith("/.") || minusculas.contains("%2f") || minusculas.contains("%2e")
                || minusculas.contains("%5c") || minusculas.contains("%00") || minusculas.contains(";");
    }

    private static void agregarEncabezadosSeguridad(ServerHttpResponse response, String ruta) {
        var headers = response.getHeaders();
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set("X-Frame-Options", "DENY");
        headers.set("Referrer-Policy", "no-referrer");
        headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
        headers.set("Cross-Origin-Resource-Policy", "same-site");
        if (ruta.startsWith("/api")) {
            // Las respuestas de la API son JSON: no deben ejecutar nada ni guardarse en caché
            headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
            headers.set("Cache-Control", "no-store");
        }
    }

    private Mono<Void> rechazar(Solicitud s, HttpStatus estado, String evento, String usuario, String error, String mensaje) {
        auditoria.registrar(evento, s.ip(), usuario, s.metodo(), s.ruta(), estado.value(), mensaje);
        return escribirJson(s.exchange().getResponse(), estado, error, mensaje);
    }

    static Mono<Void> escribirJson(ServerHttpResponse response, HttpStatus estado, String error, String mensaje) {
        Map<String, Object> cuerpo = new LinkedHashMap<>();
        cuerpo.put("status", estado.value());
        cuerpo.put("error", error);
        cuerpo.put("mensaje", mensaje);
        byte[] bytes = JsonSimple.escribir(cuerpo).getBytes(StandardCharsets.UTF_8);
        response.setStatusCode(estado);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        return response.writeWith(Mono.just(response.bufferFactory().wrap(bytes)));
    }

    private record Solicitud(ServerWebExchange exchange, String metodo, String ruta, String ip) {
    }
}
