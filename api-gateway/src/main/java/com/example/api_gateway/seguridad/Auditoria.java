package com.example.api_gateway.seguridad;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Registro de eventos de seguridad. Cada evento se escribe como una línea JSON en el logger "AUDITORIA",
 * que logback envía a la consola (docker compose logs) y al archivo logs/auditoria.log (volumen persistente).
 */
@Component
public class Auditoria {

    private static final Logger LOG = LoggerFactory.getLogger("AUDITORIA");

    public void registrar(String evento, String ip, String usuario, String metodo, String ruta, int estado, String detalle) {
        Map<String, Object> linea = new LinkedHashMap<>();
        linea.put("fecha", Instant.now().toString());
        linea.put("evento", evento);
        linea.put("ip", ip);
        linea.put("usuario", usuario == null ? "-" : usuario);
        linea.put("metodo", metodo);
        linea.put("ruta", ruta);
        linea.put("estado", estado);
        linea.put("detalle", detalle == null ? "" : detalle);
        String json = JsonSimple.escribir(linea);
        if (estado >= 400) {
            LOG.warn(json);
        } else {
            LOG.info(json);
        }
    }
}
