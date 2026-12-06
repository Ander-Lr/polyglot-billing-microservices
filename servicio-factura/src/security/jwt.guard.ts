import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { errors, jwtVerify } from 'jose';
import type { Request } from 'express';
import 'dotenv/config';
import { ADMINISTRADOR, CLAVE_PUBLICO, CLAVE_ROLES, USUARIO, type Rol } from './roles.decorator.js';

export interface Sesion {
  usuario: string;
  rol: Rol;
}

function leerSecreto(): Uint8Array {
  const secreto = new TextEncoder().encode(process.env.JWT_SECRET ?? '');
  if (secreto.length < 32) {
    throw new Error('JWT_SECRET no está definido o tiene menos de 32 caracteres');
  }
  return secreto;
}

/**
 * Guard global: el servicio no confía en una solicitud solo porque llega por la red interna.
 * Verifica el JWT emitido por el API Gateway (firma HS256, emisor, audiencia y expiración)
 * y que el rol del usuario esté entre los permitidos por @Roles.
 */
@Injectable()
export class JwtGuard implements CanActivate {
  private readonly logger = new Logger('Seguridad');
  private readonly secreto = leerSecreto();

  constructor(private readonly reflector: Reflector) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const objetivos = [contexto.getHandler(), contexto.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(CLAVE_PUBLICO, objetivos)) {
      return true;
    }

    const req = contexto.switchToHttp().getRequest<Request & { sesion?: Sesion }>();
    const encabezado = req.headers.authorization;
    if (!encabezado || !/^Bearer\s+\S+$/i.test(encabezado)) {
      this.logger.warn(`TOKEN_AUSENTE ${req.method} ${req.originalUrl}`);
      throw new UnauthorizedException('Debe enviar un token de acceso válido');
    }

    let sesion: Sesion;
    try {
      const { payload } = await jwtVerify(encabezado.split(/\s+/)[1], this.secreto, {
        algorithms: ['HS256'], // Solo HS256: se rechaza "none" y cualquier otro algoritmo
        issuer: 'api-gateway',
        audience: 'microservicios',
        requiredClaims: ['exp', 'sub'],
      });
      if (payload.rol !== ADMINISTRADOR && payload.rol !== USUARIO) {
        throw new Error('rol inválido');
      }
      sesion = { usuario: String(payload.sub), rol: payload.rol };
    } catch (error) {
      this.logger.warn(`TOKEN_INVALIDO ${req.method} ${req.originalUrl}: ${(error as Error).message}`);
      throw new UnauthorizedException(error instanceof errors.JWTExpired ? 'El token expiró' : 'Token inválido');
    }

    const permitidos = this.reflector.getAllAndOverride<Rol[] | undefined>(CLAVE_ROLES, objetivos)
      ?? [ADMINISTRADOR, USUARIO];
    if (!permitidos.includes(sesion.rol)) {
      this.logger.warn(`ACCESO_DENEGADO ${sesion.usuario} (${sesion.rol}) ${req.method} ${req.originalUrl}`);
      throw new ForbiddenException(`El rol ${sesion.rol} no tiene permiso para esta operación`);
    }
    req.sesion = sesion;
    return true;
  }
}
