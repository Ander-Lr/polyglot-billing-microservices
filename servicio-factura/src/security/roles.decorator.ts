import { SetMetadata } from '@nestjs/common';

export const ADMINISTRADOR = 'ADMINISTRADOR';
export const USUARIO = 'USUARIO';
export type Rol = typeof ADMINISTRADOR | typeof USUARIO;

export const CLAVE_ROLES = 'roles';
export const CLAVE_PUBLICO = 'publico';

/** Roles que pueden ejecutar la operación (en el método o en todo el controlador). */
export const Roles = (...roles: Rol[]) => SetMetadata(CLAVE_ROLES, roles);

/** Ruta que no exige token (solo la respuesta de bienvenida del servicio). */
export const Publico = () => SetMetadata(CLAVE_PUBLICO, true);
