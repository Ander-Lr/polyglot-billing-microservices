package com.example.api_gateway.seguridad;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Emisión y verificación de JSON Web Tokens firmados con HMAC-SHA256 (HS256).
 * El mismo secreto (JWT_SECRET) lo usan los microservicios para verificar el token,
 * de modo que ninguno confía en una solicitud solo porque viene de la red interna.
 */
public class TokenJwt {

    public static final String EMISOR = "api-gateway";
    public static final String AUDIENCIA = "microservicios";
    private static final String CABECERA = Base64.getUrlEncoder().withoutPadding()
            .encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));

    private final byte[] secreto;
    private final long segundosValidez;
    private final Clock reloj;

    public TokenJwt(String secreto, long minutosValidez, Clock reloj) {
        if (secreto == null || secreto.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("JWT_SECRET debe tener al menos 32 caracteres");
        }
        if (minutosValidez < 1) {
            throw new IllegalStateException("La validez del token debe ser de al menos 1 minuto");
        }
        this.secreto = secreto.getBytes(StandardCharsets.UTF_8);
        this.segundosValidez = minutosValidez * 60;
        this.reloj = reloj;
    }

    public long segundosValidez() {
        return segundosValidez;
    }

    public String emitir(String usuario, String rol) {
        long ahora = reloj.instant().getEpochSecond();
        Map<String, Object> contenido = new LinkedHashMap<>();
        contenido.put("iss", EMISOR);
        contenido.put("aud", AUDIENCIA);
        contenido.put("sub", usuario);
        contenido.put("rol", rol);
        contenido.put("iat", ahora);
        contenido.put("exp", ahora + segundosValidez);
        contenido.put("jti", UUID.randomUUID().toString());
        String cuerpo = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(JsonSimple.escribir(contenido).getBytes(StandardCharsets.UTF_8));
        String firmado = CABECERA + "." + cuerpo;
        return firmado + "." + firmar(firmado);
    }

    /** Devuelve los datos del token o lanza TokenInvalidoException con el motivo. */
    public Sesion verificar(String token) {
        if (token == null || token.isBlank()) {
            throw new TokenInvalidoException("Token ausente");
        }
        String[] partes = token.split("\\.", -1);
        if (partes.length != 3) {
            throw new TokenInvalidoException("Formato de token inválido");
        }
        Map<String, Object> cabecera = decodificar(partes[0]);
        if (!"HS256".equals(cabecera.get("alg"))) {
            // Evita ataques que cambian el algoritmo (por ejemplo "none")
            throw new TokenInvalidoException("Algoritmo no permitido");
        }
        byte[] esperada = firmar(partes[0] + "." + partes[1]).getBytes(StandardCharsets.US_ASCII);
        if (!MessageDigest.isEqual(esperada, partes[2].getBytes(StandardCharsets.US_ASCII))) {
            throw new TokenInvalidoException("Firma inválida");
        }
        Map<String, Object> datos = decodificar(partes[1]);
        if (!EMISOR.equals(datos.get("iss")) || !AUDIENCIA.equals(datos.get("aud"))) {
            throw new TokenInvalidoException("Emisor o audiencia no válidos");
        }
        if (!(datos.get("exp") instanceof Long expira) || expira <= reloj.instant().getEpochSecond()) {
            throw new TokenInvalidoException("Token expirado");
        }
        if (!(datos.get("sub") instanceof String usuario) || !(datos.get("rol") instanceof String rol)) {
            throw new TokenInvalidoException("El token no tiene usuario o rol");
        }
        return new Sesion(usuario, rol, expira);
    }

    private String firmar(String contenido) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secreto, "HmacSHA256"));
            return Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(mac.doFinal(contenido.getBytes(StandardCharsets.US_ASCII)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("No se pudo firmar el token", e);
        }
    }

    private static Map<String, Object> decodificar(String parte) {
        try {
            return JsonSimple.leer(new String(Base64.getUrlDecoder().decode(parte), StandardCharsets.UTF_8));
        } catch (IllegalArgumentException e) {
            throw new TokenInvalidoException("Token mal formado");
        }
    }

    public record Sesion(String usuario, String rol, long expira) {
    }

    public static class TokenInvalidoException extends RuntimeException {
        public TokenInvalidoException(String motivo) {
            super(motivo);
        }
    }
}
