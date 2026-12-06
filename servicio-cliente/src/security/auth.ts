import type { FastifyReply, FastifyRequest } from "fastify";
import { errors, jwtVerify } from "jose";
import "../config/config";

// El servicio no confía en una solicitud solo porque llega por la red interna de Docker:
// verifica por sí mismo el JWT emitido por el API Gateway y el rol del usuario.

export const ADMINISTRADOR = "ADMINISTRADOR";
export const USUARIO = "USUARIO";
type Rol = typeof ADMINISTRADOR | typeof USUARIO;

export type Sesion = { usuario: string; rol: Rol };

declare module "fastify" {
    interface FastifyRequest {
        sesion?: Sesion;
    }
}

const secretoTexto = process.env.JWT_SECRET ?? "";
if (new TextEncoder().encode(secretoTexto).length < 32) {
    throw new Error("JWT_SECRET no está definido o tiene menos de 32 caracteres");
}
const secreto = new TextEncoder().encode(secretoTexto);

function noAutorizado(res: FastifyReply, mensaje: string) {
    return res.code(401).header("WWW-Authenticate", "Bearer").send({ mensaje });
}

// Hook onRequest: exige un token válido en todas las rutas del router de clientes
export async function autenticar(req: FastifyRequest, res: FastifyReply) {
    const encabezado = req.headers.authorization;
    if (!encabezado || !/^Bearer\s+\S+$/i.test(encabezado)) {
        req.log.warn({ evento: "TOKEN_AUSENTE", ruta: req.url }, "Solicitud sin token rechazada");
        return noAutorizado(res, "Debe enviar un token de acceso válido");
    }
    try {
        const { payload } = await jwtVerify(encabezado.split(/\s+/)[1]!, secreto, {
            algorithms: ["HS256"], // Solo HS256: se rechaza "none" y cualquier otro algoritmo
            issuer: "api-gateway",
            audience: "microservicios",
            requiredClaims: ["exp", "sub"]
        });
        if (payload.rol !== ADMINISTRADOR && payload.rol !== USUARIO) {
            return noAutorizado(res, "El token no tiene un rol válido");
        }
        req.sesion = { usuario: String(payload.sub), rol: payload.rol };
    } catch (error) {
        const expirado = error instanceof errors.JWTExpired;
        req.log.warn({ evento: "TOKEN_INVALIDO", ruta: req.url, motivo: (error as Error).message }, "Token rechazado");
        return noAutorizado(res, expirado ? "El token expiró" : "Token inválido");
    }
}

// preHandler por ruta: exige que el rol del usuario esté entre los permitidos
export function permitir(...roles: Rol[]) {
    return async (req: FastifyRequest, res: FastifyReply) => {
        const rol = req.sesion?.rol;
        if (!rol || !roles.includes(rol)) {
            req.log.warn({ evento: "ACCESO_DENEGADO", usuario: req.sesion?.usuario, rol, ruta: req.url }, "Acceso denegado");
            return res.code(403).send({ mensaje: `El rol ${rol} no tiene permiso para esta operación` });
        }
    };
}
