package com.example.api_gateway.seguridad;

import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/**
 * Usuarios del sistema. Las credenciales llegan por variables de entorno (archivo .env que no se sube a Git).
 * Al arrancar, cada contraseña se transforma con PBKDF2-HMAC-SHA256 y una sal aleatoria; en memoria
 * solo queda ese hash, y la comparación se hace en tiempo constante.
 */
public class Usuarios {

    private static final int ITERACIONES = 120_000;
    private static final SecureRandom ALEATORIO = new SecureRandom();

    private final Map<String, Cuenta> cuentas = new LinkedHashMap<>();
    private final byte[] salFicticia = nuevaSal();
    private final byte[] hashFicticio = hash("\u0000usuario-inexistente", salFicticia);

    public Usuarios agregar(String usuario, String contrasena, String rol) {
        if (usuario == null || usuario.isBlank()) {
            throw new IllegalStateException("Falta el nombre de usuario para el rol " + rol);
        }
        if (contrasena == null || contrasena.length() < 8) {
            throw new IllegalStateException("La contraseña de " + usuario + " debe tener al menos 8 caracteres");
        }
        if (!ReglasAcceso.ROLES.contains(rol)) {
            throw new IllegalStateException("Rol desconocido: " + rol);
        }
        byte[] sal = nuevaSal();
        cuentas.put(usuario, new Cuenta(rol, sal, hash(contrasena, sal)));
        return this;
    }

    /** Devuelve el rol si las credenciales son correctas. */
    public Optional<String> autenticar(String usuario, String contrasena) {
        Cuenta cuenta = usuario == null ? null : cuentas.get(usuario);
        String clave = contrasena == null ? "" : contrasena;
        // Si el usuario no existe se calcula igual un hash, para no revelar por el tiempo de respuesta qué usuarios existen
        boolean coincide = cuenta == null
                ? MessageDigest.isEqual(hashFicticio, hash(clave, salFicticia)) && false
                : MessageDigest.isEqual(cuenta.hash, hash(clave, cuenta.sal));
        return coincide ? Optional.of(cuenta.rol) : Optional.empty();
    }

    private static byte[] nuevaSal() {
        byte[] sal = new byte[16];
        ALEATORIO.nextBytes(sal);
        return sal;
    }

    private static byte[] hash(String contrasena, byte[] sal) {
        try {
            PBEKeySpec especificacion = new PBEKeySpec(contrasena.toCharArray(), sal, ITERACIONES, 256);
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(especificacion).getEncoded();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private record Cuenta(String rol, byte[] sal, byte[] hash) {
    }
}
