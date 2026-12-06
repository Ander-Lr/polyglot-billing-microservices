package com.example.api_gateway.seguridad;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ServerWebExchange;

import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;

/**
 * Inicio de sesión: valida usuario y contraseña y entrega un JWT firmado con el rol del usuario.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final Usuarios usuarios;
    private final TokenJwt tokenJwt;
    private final Auditoria auditoria;
    private final IpCliente ipCliente;

    public AuthController(Usuarios usuarios, TokenJwt tokenJwt, Auditoria auditoria, IpCliente ipCliente) {
        this.usuarios = usuarios;
        this.tokenJwt = tokenJwt;
        this.auditoria = auditoria;
        this.ipCliente = ipCliente;
    }

    @PostMapping("/login")
    public Mono<ResponseEntity<Map<String, Object>>> login(
            @RequestBody(required = false) Map<String, Object> cuerpo, ServerHttpRequest request) {
        String ip = ipCliente.de(request);
        Object valorUsuario = cuerpo == null ? null : cuerpo.get("usuario");
        Object valorContrasena = cuerpo == null ? null : cuerpo.get("contrasena");
        if (!(valorUsuario instanceof String usuario) || !(valorContrasena instanceof String contrasena)
                || usuario.isBlank() || contrasena.isEmpty() || usuario.length() > 50 || contrasena.length() > 128) {
            auditoria.registrar("LOGIN_FALLIDO", ip, null, "POST", "/api/auth/login", 400, "Solicitud de login mal formada");
            return Mono.just(error(HttpStatus.BAD_REQUEST, "Solicitud inválida", "Envíe usuario y contrasena como texto"));
        }

        // PBKDF2 es costoso a propósito: se ejecuta fuera del hilo de eventos de Netty
        return Mono.fromCallable(() -> usuarios.autenticar(usuario, contrasena))
                .subscribeOn(Schedulers.boundedElastic())
                .map((Optional<String> rol) -> {
                    if (rol.isEmpty()) {
                        auditoria.registrar("LOGIN_FALLIDO", ip, usuario, "POST", "/api/auth/login", 401, "Credenciales incorrectas");
                        return error(HttpStatus.UNAUTHORIZED, "No autorizado", "Usuario o contraseña incorrectos");
                    }
                    auditoria.registrar("LOGIN_EXITOSO", ip, usuario, "POST", "/api/auth/login", 200, "rol=" + rol.get());
                    Map<String, Object> respuesta = new LinkedHashMap<>();
                    respuesta.put("token", tokenJwt.emitir(usuario, rol.get()));
                    respuesta.put("tipo", "Bearer");
                    respuesta.put("expiraEn", tokenJwt.segundosValidez());
                    respuesta.put("usuario", usuario);
                    respuesta.put("rol", rol.get());
                    return ResponseEntity.ok(respuesta);
                });
    }

    /** Datos de la sesión actual; el FiltroSeguridad ya verificó el token antes de llegar aquí. */
    @GetMapping("/perfil")
    public Map<String, Object> perfil(ServerWebExchange exchange) {
        TokenJwt.Sesion sesion = exchange.getAttribute(FiltroSeguridad.ATRIBUTO_SESION);
        Map<String, Object> respuesta = new LinkedHashMap<>();
        if (sesion != null) {
            respuesta.put("usuario", sesion.usuario());
            respuesta.put("rol", sesion.rol());
            respuesta.put("expira", sesion.expira());
        }
        return respuesta;
    }

    private static ResponseEntity<Map<String, Object>> error(HttpStatus estado, String error, String mensaje) {
        Map<String, Object> cuerpo = new LinkedHashMap<>();
        cuerpo.put("status", estado.value());
        cuerpo.put("error", error);
        cuerpo.put("mensaje", mensaje);
        return ResponseEntity.status(estado).body(cuerpo);
    }
}
