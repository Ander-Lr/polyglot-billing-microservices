package com.example.api_gateway.error;

import java.net.ConnectException;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeoutException;

import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebExceptionHandler;

import reactor.core.publisher.Mono;

/**
 * Cuando un microservicio está caído o no responde, el gateway devolvía 500.
 * Este manejador responde 503 (Servicio no disponible) con un JSON claro.
 * Se ejecuta antes que el manejador de errores por defecto de Spring (orden -1).
 */
@Component
@Order(-2)
public class ServicioNoDisponibleHandler implements WebExceptionHandler {

    private static final byte[] CUERPO = """
            {"status":503,"error":"Servicio no disponible","mensaje":"El microservicio solicitado no responde, intente más tarde"}"""
            .getBytes(StandardCharsets.UTF_8);

    @Override
    public Mono<Void> handle(ServerWebExchange exchange, Throwable ex) {
        ServerHttpResponse response = exchange.getResponse();
        if (!esServicioCaido(ex) || response.isCommitted()) {
            return Mono.error(ex);
        }
        response.setStatusCode(HttpStatus.SERVICE_UNAVAILABLE);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        return response.writeWith(Mono.just(response.bufferFactory().wrap(CUERPO)));
    }

    // Conexión rechazada, nombre de contenedor inexistente o tiempo de espera agotado
    private static boolean esServicioCaido(Throwable ex) {
        for (Throwable causa = ex; causa != null; causa = causa.getCause()) {
            if (causa instanceof ConnectException
                    || causa instanceof UnknownHostException
                    || causa instanceof TimeoutException) {
                return true;
            }
        }
        return false;
    }
}
