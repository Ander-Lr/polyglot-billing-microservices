package com.example.api_gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;

/**
 * Pruebas de las medidas de seguridad del gateway: JWT, RBAC, CORS y encabezados.
 * Los microservicios apuntan a un puerto cerrado: si la seguridad deja pasar la solicitud,
 * la respuesta es 503 (el gateway intentó reenviarla); si la bloquea, es 401 o 403.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "CLIENTE_SERVICE_URL=http://127.0.0.1:1",
                "PRODUCTO_SERVICE_URL=http://127.0.0.1:1",
                "FACTURA_SERVICE_URL=http://127.0.0.1:1",
                "RATE_LIMIT_LOGIN=50",
                "JWT_SECRET=" + DatosPrueba.SECRETO,
                "ADMIN_USERNAME=" + DatosPrueba.ADMIN, "ADMIN_PASSWORD=" + DatosPrueba.CLAVE_ADMIN,
                "USER_USERNAME=" + DatosPrueba.USUARIO, "USER_PASSWORD=" + DatosPrueba.CLAVE_USUARIO })
class SeguridadTests {

    private final HttpClient http = HttpClient.newHttpClient();

    @Value("${local.server.port}")
    private int puerto;

    private HttpResponse<String> enviar(String metodo, String ruta, String token, String cuerpo, String... encabezados)
            throws Exception {
        HttpRequest.Builder solicitud = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + puerto + ruta))
                .method(metodo, cuerpo == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(cuerpo));
        if (cuerpo != null) {
            solicitud.header("Content-Type", "application/json");
        }
        if (token != null) {
            solicitud.header("Authorization", "Bearer " + token);
        }
        for (int i = 0; i < encabezados.length; i += 2) {
            solicitud.header(encabezados[i], encabezados[i + 1]);
        }
        return http.send(solicitud.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void rechazaSolicitudesSinToken() throws Exception {
        HttpResponse<String> respuesta = enviar("GET", "/api/productos", null, null);
        assertThat(respuesta.statusCode()).isEqualTo(401);
        assertThat(respuesta.headers().firstValue("WWW-Authenticate")).isPresent();
    }

    @Test
    void rechazaTokenManipulado() throws Exception {
        String token = DatosPrueba.token(DatosPrueba.USUARIO, "USUARIO");
        String manipulado = token.substring(0, token.length() - 2) + (token.endsWith("A") ? "BB" : "AA");
        assertThat(enviar("GET", "/api/productos", manipulado, null).statusCode()).isEqualTo(401);
    }

    @Test
    void iniciaSesionYEntregaUnToken() throws Exception {
        HttpResponse<String> respuesta = enviar("POST", "/api/auth/login", null,
                "{\"usuario\":\"" + DatosPrueba.ADMIN + "\",\"contrasena\":\"" + DatosPrueba.CLAVE_ADMIN + "\"}");
        assertThat(respuesta.statusCode()).isEqualTo(200);
        assertThat(respuesta.body()).contains("\"token\"").contains("ADMINISTRADOR");
    }

    @Test
    void rechazaCredencialesIncorrectas() throws Exception {
        HttpResponse<String> respuesta = enviar("POST", "/api/auth/login", null,
                "{\"usuario\":\"" + DatosPrueba.ADMIN + "\",\"contrasena\":\"incorrecta\"}");
        assertThat(respuesta.statusCode()).isEqualTo(401);
    }

    @Test
    void usuarioPuedeConsultarPeroNoEliminar() throws Exception {
        String token = DatosPrueba.token(DatosPrueba.USUARIO, "USUARIO");
        assertThat(enviar("GET", "/api/clientes", token, null).statusCode()).isEqualTo(503);
        assertThat(enviar("DELETE", "/api/clientes/1", token, null).statusCode()).isEqualTo(403);
        assertThat(enviar("POST", "/api/productos", token, "{}").statusCode()).isEqualTo(403);
    }

    @Test
    void administradorPuedeEliminar() throws Exception {
        String token = DatosPrueba.token(DatosPrueba.ADMIN, "ADMINISTRADOR");
        assertThat(enviar("DELETE", "/api/clientes/1", token, null).statusCode()).isEqualTo(503);
    }

    @Test
    void rechazaOrigenesNoPermitidos() throws Exception {
        HttpResponse<String> respuesta = enviar("GET", "/api/productos", null, null, "Origin", "http://sitio-malicioso.com");
        assertThat(respuesta.statusCode()).isEqualTo(403);
    }

    @Test
    void respondePreflightDeOrigenPermitido() throws Exception {
        HttpResponse<String> respuesta = enviar("OPTIONS", "/api/productos", null, null,
                "Origin", "http://localhost:8080", "Access-Control-Request-Method", "DELETE");
        assertThat(respuesta.statusCode()).isEqualTo(204);
        assertThat(respuesta.headers().firstValue("Access-Control-Allow-Origin")).hasValue("http://localhost:8080");
    }

    @Test
    void agregaEncabezadosDeSeguridad() throws Exception {
        HttpResponse<String> respuesta = enviar("GET", "/api/productos", null, null);
        assertThat(respuesta.headers().firstValue("X-Content-Type-Options")).hasValue("nosniff");
        assertThat(respuesta.headers().firstValue("X-Frame-Options")).hasValue("DENY");
        assertThat(respuesta.headers().firstValue("Content-Security-Policy")).isPresent();
    }

    @Test
    void rechazaRutasManipuladas() throws Exception {
        String token = DatosPrueba.token(DatosPrueba.USUARIO, "USUARIO");
        assertThat(enviar("DELETE", "/api/clientes/%2e%2e/1", token, null).statusCode()).isEqualTo(400);
    }
}
