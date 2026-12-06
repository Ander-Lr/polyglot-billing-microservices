package com.example.api_gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;

// Con un límite de 3 intentos de login por minuto, el cuarto intento recibe 429
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "RATE_LIMIT_LOGIN=3",
                "JWT_SECRET=" + DatosPrueba.SECRETO,
                "ADMIN_USERNAME=" + DatosPrueba.ADMIN, "ADMIN_PASSWORD=" + DatosPrueba.CLAVE_ADMIN,
                "USER_USERNAME=" + DatosPrueba.USUARIO, "USER_PASSWORD=" + DatosPrueba.CLAVE_USUARIO })
class LimiteSolicitudesTests {

    @Value("${local.server.port}")
    private int puerto;

    @Test
    void bloqueaLosIntentosDeLoginQueSuperanElLimite() throws Exception {
        HttpClient http = HttpClient.newHttpClient();
        HttpRequest intento = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + puerto + "/api/auth/login"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"usuario\":\"admin\",\"contrasena\":\"adivinando\"}"))
                .build();

        for (int i = 0; i < 3; i++) {
            assertThat(http.send(intento, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(401);
        }
        HttpResponse<String> bloqueado = http.send(intento, HttpResponse.BodyHandlers.ofString());
        assertThat(bloqueado.statusCode()).isEqualTo(429);
        assertThat(bloqueado.headers().firstValue("Retry-After")).isPresent();
    }
}
