// Cliente HTTP único de la aplicación.
// Todas las rutas son relativas a /api: el navegador solo habla con el API Gateway
// (en desarrollo mediante el proxy de Vite y en Docker mediante Nginx).

const BASE = '/api';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, mensaje: string) {
    super(mensaje);
    this.status = status;
  }
}

// Cada microservicio devuelve los errores con un formato distinto:
// Cliente y Gateway -> { mensaje }, Producto (FastAPI) -> { detail }, Factura (NestJS) -> { message }
function mensajeDeError(cuerpo: unknown, status: number): string {
  if (cuerpo && typeof cuerpo === 'object') {
    const datos = cuerpo as Record<string, unknown>;
    if (typeof datos.mensaje === 'string') return datos.mensaje;
    if (typeof datos.message === 'string') return datos.message;
    if (Array.isArray(datos.message)) return datos.message.join('. ');
    if (typeof datos.detail === 'string') return datos.detail;
    if (Array.isArray(datos.detail)) {
      return datos.detail
        .map((error) => {
          const campo = Array.isArray(error?.loc) ? error.loc[error.loc.length - 1] : '';
          return campo ? `${campo}: ${error.msg}` : String(error?.msg ?? '');
        })
        .join('. ');
    }
  }
  if (status === 503) return 'El servicio no está disponible, intente más tarde';
  return `Error inesperado (${status})`;
}

async function solicitar<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      method: metodo,
      headers: cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el API Gateway');
  }

  const texto = await respuesta.text();
  let datos: unknown = null;
  if (texto) {
    try {
      datos = JSON.parse(texto);
    } catch {
      datos = texto;
    }
  }

  if (!respuesta.ok) {
    throw new ApiError(respuesta.status, mensajeDeError(datos, respuesta.status));
  }
  return datos as T;
}

export const http = {
  get: <T>(ruta: string) => solicitar<T>('GET', ruta),
  post: <T>(ruta: string, cuerpo: unknown) => solicitar<T>('POST', ruta, cuerpo),
  put: <T>(ruta: string, cuerpo: unknown) => solicitar<T>('PUT', ruta, cuerpo),
  patch: <T>(ruta: string, cuerpo: unknown) => solicitar<T>('PATCH', ruta, cuerpo),
  delete: <T>(ruta: string) => solicitar<T>('DELETE', ruta),
};

export function textoDeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado';
}
