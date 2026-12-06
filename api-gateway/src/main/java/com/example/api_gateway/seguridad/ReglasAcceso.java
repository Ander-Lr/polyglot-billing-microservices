package com.example.api_gateway.seguridad;

import java.util.Set;

/**
 * Control de acceso basado en roles (RBAC) del API Gateway.
 *
 * USUARIO       : consulta clientes, productos y facturas; registra clientes y facturas.
 * ADMINISTRADOR : todo lo anterior y además actualiza y elimina registros y gestiona productos.
 *
 * Los microservicios aplican las mismas reglas de nuevo (defensa en profundidad).
 */
public final class ReglasAcceso {

    public static final String ADMINISTRADOR = "ADMINISTRADOR";
    public static final String USUARIO = "USUARIO";
    public static final Set<String> ROLES = Set.of(ADMINISTRADOR, USUARIO);

    private static final Set<String> TODOS = ROLES;
    private static final Set<String> SOLO_ADMIN = Set.of(ADMINISTRADOR);

    private ReglasAcceso() {
    }

    /** Rutas que no exigen token. */
    public static boolean esPublica(String metodo, String ruta) {
        if ("/api/auth/login".equals(ruta)) {
            return "POST".equals(metodo);
        }
        // Todo /api/** necesita token; la portada y la documentación (solo en desarrollo) son públicas
        return !ruta.equals("/api") && !ruta.startsWith("/api/");
    }

    /** Roles que pueden ejecutar la operación. */
    public static Set<String> rolesPermitidos(String metodo, String ruta) {
        if ("GET".equals(metodo) || "HEAD".equals(metodo)) {
            return TODOS;
        }
        if ("POST".equals(metodo) && (ruta.equals("/api/clientes") || ruta.equals("/api/facturas")
                || ruta.matches("/api/facturas/[^/]+/detalles"))) {
            return TODOS;
        }
        return SOLO_ADMIN;
    }
}
