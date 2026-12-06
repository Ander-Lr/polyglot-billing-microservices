package com.example.api_gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;

// El servicio de clientes apunta a un puerto donde no escucha nadie (servicio caído)
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "CLIENTE_SERVICE_URL=http://127.0.0.1:1",
                "JWT_SECRET=" + DatosPrueba.SECRETO,
                "ADMIN_USERNAME=" + DatosPrueba.ADMIN, "ADMIN_PASSWORD=" + DatosPrueba.CLAVE_ADMIN,
                "USER_USERNAME=" + DatosPrueba.USUARIO, "USER_PASSWORD=" + DatosPrueba.CLAVE_USUARIO })
class ServicioNoDisponibleTests {

    @Value("${local.server.port}")
    private int puerto;

    @Test
    void respondeServicioNoDisponibleCuandoElMicroservicioEstaCaido() throws Exception {
        HttpResponse<String> respuesta = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + puerto + "/api/clientes"))
                        .header("Authorization", "Bearer " + DatosPrueba.token(DatosPrueba.USUARIO, "USUARIO"))
                        .build(),
                HttpResponse.BodyHandlers.ofString());

        assertThat(respuesta.statusCode()).isEqualTo(503);
        assertThat(respuesta.body()).contains("Servicio no disponible");
    }
}
