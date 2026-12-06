package com.example.api_gateway.seguridad;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;

/**
 * Obtiene la IP real del cliente. El encabezado X-Real-IP solo se acepta cuando la solicitud viene de un
 * proxy confiable (el contenedor "frontend" con Nginx); si viene de cualquier otro origen se ignora,
 * así un atacante no puede falsificar su IP para evadir la limitación de solicitudes.
 */
@Component
public class IpCliente {

    private static final long REFRESCO_MS = 30_000;

    private final String[] proxiesConfiables;
    private volatile Set<String> ipsConfiables = Set.of();
    private volatile long ultimaResolucion;

    public IpCliente(@Value("${seguridad.proxies-confiables:}") String proxies) {
        this.proxiesConfiables = Arrays.stream(proxies.split(","))
                .map(String::trim).filter(p -> !p.isEmpty()).toArray(String[]::new);
    }

    public String de(ServerHttpRequest request) {
        InetSocketAddress remota = request.getRemoteAddress();
        String ipRemota = remota == null || remota.getAddress() == null ? "desconocida" : remota.getAddress().getHostAddress();
        String reenviada = request.getHeaders().getFirst("X-Real-IP");
        if (reenviada != null && !reenviada.isBlank() && confiables().contains(ipRemota)) {
            return reenviada.trim();
        }
        return ipRemota;
    }

    // Los nombres de los contenedores se resuelven por el DNS de Docker y se guardan en caché unos segundos
    private Set<String> confiables() {
        long ahora = System.currentTimeMillis();
        if (ahora - ultimaResolucion > REFRESCO_MS) {
            Set<String> ips = new HashSet<>();
            for (String nombre : proxiesConfiables) {
                try {
                    for (InetAddress direccion : InetAddress.getAllByName(nombre)) {
                        ips.add(direccion.getHostAddress());
                    }
                } catch (UnknownHostException e) {
                    // El proxy aún no existe (por ejemplo, fuera de Docker): no se confía en él
                }
            }
            ipsConfiables = Set.copyOf(ips);
            ultimaResolucion = ahora;
        }
        return ipsConfiables;
    }
}
