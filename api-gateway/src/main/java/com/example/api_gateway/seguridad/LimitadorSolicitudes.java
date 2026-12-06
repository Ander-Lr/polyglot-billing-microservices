package com.example.api_gateway.seguridad;

import java.time.Clock;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Limitación de solicitudes (rate limiting) por ventana fija de tiempo.
 * Cada clave (IP del cliente) puede hacer como máximo "limite" solicitudes por ventana.
 */
public class LimitadorSolicitudes {

    private final int limite;
    private final long milisVentana;
    private final Clock reloj;
    private final ConcurrentHashMap<String, Ventana> ventanas = new ConcurrentHashMap<>();

    public LimitadorSolicitudes(int limite, long segundosVentana, Clock reloj) {
        if (limite < 1 || segundosVentana < 1) {
            throw new IllegalStateException("El límite y la ventana deben ser mayores que cero");
        }
        this.limite = limite;
        this.milisVentana = segundosVentana * 1000;
        this.reloj = reloj;
    }

    public int limite() {
        return limite;
    }

    public Resultado consumir(String clave) {
        long ahora = reloj.millis();
        if (ventanas.size() > 10_000) {
            // Evita que la memoria crezca sin control con muchas IP distintas
            ventanas.values().removeIf(v -> v.inicio + milisVentana <= ahora);
        }
        Ventana ventana = ventanas.compute(clave, (k, actual) -> {
            if (actual == null || actual.inicio + milisVentana <= ahora) {
                return new Ventana(ahora, 1);
            }
            return new Ventana(actual.inicio, actual.usadas + 1);
        });
        long segundosRestantes = Math.max(1, (ventana.inicio + milisVentana - ahora + 999) / 1000);
        return new Resultado(ventana.usadas <= limite, Math.max(0, limite - ventana.usadas), segundosRestantes);
    }

    private record Ventana(long inicio, int usadas) {
    }

    public record Resultado(boolean permitido, int restantes, long reintentarEnSegundos) {
    }
}
