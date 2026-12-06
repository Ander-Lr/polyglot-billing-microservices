package com.example.api_gateway;

import java.time.Clock;

import com.example.api_gateway.seguridad.TokenJwt;

/** Credenciales y secreto usados solo en las pruebas automáticas. */
final class DatosPrueba {

    static final String SECRETO = "secreto-de-pruebas-con-mas-de-32-caracteres";
    static final String ADMIN = "admin";
    static final String CLAVE_ADMIN = "Admin-Prueba-123";
    static final String USUARIO = "cajero";
    static final String CLAVE_USUARIO = "Cajero-Prueba-123";

    private DatosPrueba() {
    }

    static String token(String usuario, String rol) {
        return new TokenJwt(SECRETO, 60, Clock.systemUTC()).emitir(usuario, rol);
    }
}
