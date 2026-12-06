package com.example.api_gateway.seguridad;

import java.time.Clock;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Crea los componentes de seguridad a partir de las variables de entorno.
 * Si falta un secreto o una credencial, el gateway no arranca (falla segura).
 */
@Configuration
public class ConfiguracionSeguridad {

    @Bean
    public TokenJwt tokenJwt(
            @Value("${seguridad.jwt.secreto:}") String secreto,
            @Value("${seguridad.jwt.minutos:60}") long minutos) {
        return new TokenJwt(secreto, minutos, Clock.systemUTC());
    }

    @Bean
    public Usuarios usuarios(
            @Value("${seguridad.admin.usuario:}") String admin,
            @Value("${seguridad.admin.contrasena:}") String contrasenaAdmin,
            @Value("${seguridad.usuario.usuario:}") String usuario,
            @Value("${seguridad.usuario.contrasena:}") String contrasenaUsuario) {
        if (admin.equals(usuario)) {
            throw new IllegalStateException("ADMIN_USERNAME y USER_USERNAME deben ser distintos");
        }
        return new Usuarios()
                .agregar(admin, contrasenaAdmin, ReglasAcceso.ADMINISTRADOR)
                .agregar(usuario, contrasenaUsuario, ReglasAcceso.USUARIO);
    }
}
