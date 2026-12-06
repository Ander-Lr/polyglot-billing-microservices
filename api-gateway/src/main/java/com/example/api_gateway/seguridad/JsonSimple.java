package com.example.api_gateway.seguridad;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Lectura y escritura de objetos JSON planos (texto, números y booleanos).
 * Basta para el contenido de un JWT y para las respuestas de error del gateway,
 * y no depende de la versión de Jackson que traiga Spring Boot.
 */
public final class JsonSimple {

    private JsonSimple() {
    }

    public static String escribir(Map<String, ?> datos) {
        StringBuilder json = new StringBuilder("{");
        boolean primero = true;
        for (Map.Entry<String, ?> entrada : datos.entrySet()) {
            if (!primero) {
                json.append(',');
            }
            primero = false;
            json.append(texto(entrada.getKey())).append(':');
            Object valor = entrada.getValue();
            if (valor == null) {
                json.append("null");
            } else if (valor instanceof Number || valor instanceof Boolean) {
                json.append(valor);
            } else {
                json.append(texto(valor.toString()));
            }
        }
        return json.append('}').toString();
    }

    public static String texto(String valor) {
        StringBuilder json = new StringBuilder("\"");
        for (char c : valor.toCharArray()) {
            switch (c) {
                case '"' -> json.append("\\\"");
                case '\\' -> json.append("\\\\");
                case '\n' -> json.append("\\n");
                case '\r' -> json.append("\\r");
                case '\t' -> json.append("\\t");
                default -> {
                    if (c < 0x20) {
                        json.append(String.format("\\u%04x", (int) c));
                    } else {
                        json.append(c);
                    }
                }
            }
        }
        return json.append('"').toString();
    }

    /** Lee un objeto JSON plano. Lanza IllegalArgumentException si el formato no es válido. */
    public static Map<String, Object> leer(String json) {
        Lector lector = new Lector(json);
        Map<String, Object> datos = lector.objeto();
        lector.espacios();
        if (!lector.fin()) {
            throw new IllegalArgumentException("Contenido extra después del objeto JSON");
        }
        return datos;
    }

    private static final class Lector {
        private final String json;
        private int pos;

        Lector(String json) {
            this.json = json;
        }

        boolean fin() {
            return pos >= json.length();
        }

        void espacios() {
            while (!fin() && Character.isWhitespace(json.charAt(pos))) {
                pos++;
            }
        }

        char siguiente() {
            if (fin()) {
                throw new IllegalArgumentException("JSON incompleto");
            }
            return json.charAt(pos++);
        }

        void esperar(char esperado) {
            espacios();
            if (siguiente() != esperado) {
                throw new IllegalArgumentException("Se esperaba '" + esperado + "'");
            }
        }

        Map<String, Object> objeto() {
            Map<String, Object> datos = new LinkedHashMap<>();
            esperar('{');
            espacios();
            if (!fin() && json.charAt(pos) == '}') {
                pos++;
                return datos;
            }
            while (true) {
                espacios();
                String clave = cadena();
                esperar(':');
                espacios();
                datos.put(clave, valor());
                espacios();
                char c = siguiente();
                if (c == '}') {
                    return datos;
                }
                if (c != ',') {
                    throw new IllegalArgumentException("Se esperaba ',' o '}'");
                }
            }
        }

        Object valor() {
            if (fin()) {
                throw new IllegalArgumentException("JSON incompleto");
            }
            char c = json.charAt(pos);
            if (c == '"') {
                return cadena();
            }
            if (json.startsWith("true", pos)) {
                pos += 4;
                return Boolean.TRUE;
            }
            if (json.startsWith("false", pos)) {
                pos += 5;
                return Boolean.FALSE;
            }
            if (json.startsWith("null", pos)) {
                pos += 4;
                return null;
            }
            int inicio = pos;
            while (!fin() && "+-0123456789.eE".indexOf(json.charAt(pos)) >= 0) {
                pos++;
            }
            if (inicio == pos) {
                throw new IllegalArgumentException("Valor JSON no admitido");
            }
            String numero = json.substring(inicio, pos);
            try {
                return numero.matches("-?\\d+") ? (Object) Long.parseLong(numero) : (Object) Double.parseDouble(numero);
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Número inválido");
            }
        }

        String cadena() {
            if (siguiente() != '"') {
                throw new IllegalArgumentException("Se esperaba una cadena");
            }
            StringBuilder texto = new StringBuilder();
            while (true) {
                char c = siguiente();
                if (c == '"') {
                    return texto.toString();
                }
                if (c != '\\') {
                    texto.append(c);
                    continue;
                }
                char escape = siguiente();
                switch (escape) {
                    case '"', '\\', '/' -> texto.append(escape);
                    case 'n' -> texto.append('\n');
                    case 'r' -> texto.append('\r');
                    case 't' -> texto.append('\t');
                    case 'b' -> texto.append('\b');
                    case 'f' -> texto.append('\f');
                    case 'u' -> {
                        if (pos + 4 > json.length()) {
                            throw new IllegalArgumentException("Escape unicode incompleto");
                        }
                        texto.append((char) Integer.parseInt(json.substring(pos, pos + 4), 16));
                        pos += 4;
                    }
                    default -> throw new IllegalArgumentException("Escape inválido");
                }
            }
        }
    }
}
