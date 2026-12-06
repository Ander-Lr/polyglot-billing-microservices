package com.example.api_gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.gateway.route.Route;
import org.springframework.cloud.gateway.route.RouteLocator;

@SpringBootTest(properties = {
		"JWT_SECRET=" + DatosPrueba.SECRETO,
		"ADMIN_USERNAME=" + DatosPrueba.ADMIN, "ADMIN_PASSWORD=" + DatosPrueba.CLAVE_ADMIN,
		"USER_USERNAME=" + DatosPrueba.USUARIO, "USER_PASSWORD=" + DatosPrueba.CLAVE_USUARIO })
class ApiGatewayApplicationTests {

	@Autowired
	private RouteLocator routeLocator;

	@Test
	void contextLoads() {
	}

	@Test
	void registraLasRutasDeLosMicroservicios() {
		List<String> rutas = routeLocator.getRoutes()
				.map(Route::getId)
				.collectList()
				.block(Duration.ofSeconds(5));

		assertThat(rutas).contains("servicio-cliente", "servicio-producto", "servicio-factura", "not-found");
	}
}
