import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';

// Guarda el encabezado Authorization de la solicitud en curso para reenviarlo cuando
// este servicio consulta a los servicios de clientes y productos (propagación del token).
// Así esos servicios también verifican la identidad del usuario original.
const contexto = new AsyncLocalStorage<{ autorizacion?: string }>();

export function middlewareContexto(req: Request, _res: Response, next: NextFunction) {
  contexto.run({ autorizacion: req.headers.authorization }, () => next());
}

export function encabezadosAutorizacion(): Record<string, string> {
  const autorizacion = contexto.getStore()?.autorizacion;
  return autorizacion ? { authorization: autorizacion } : {};
}
