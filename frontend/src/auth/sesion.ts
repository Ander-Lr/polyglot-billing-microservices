// Sesión del usuario en el navegador.
// El token se guarda en sessionStorage: se borra al cerrar la pestaña y no se envía solo (no es una cookie),
// así se evitan ataques CSRF. El rol se lee del token solo para mostrar u ocultar botones;
// quien decide los permisos es siempre el backend (API Gateway y microservicios).

export type Rol = 'ADMINISTRADOR' | 'USUARIO';

export interface Sesion {
  token: string;
  usuario: string;
  rol: Rol;
  expira: number; // segundos desde 1970
}

const CLAVE = 'sesion';
const EVENTO = 'sesion-cambiada';

function leerContenido(token: string): Partial<Sesion> & { sub?: string; exp?: number } {
  try {
    const parte = token.split('.')[1] ?? '';
    const base64 = parte.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return {};
  }
}

export function crearSesion(token: string): Sesion | null {
  const datos = leerContenido(token);
  if (!datos.sub || (datos.rol !== 'ADMINISTRADOR' && datos.rol !== 'USUARIO') || typeof datos.exp !== 'number') {
    return null;
  }
  return { token, usuario: datos.sub, rol: datos.rol, expira: datos.exp };
}

// Copia en memoria por si el navegador bloquea sessionStorage
let memoria: Sesion | null = null;

const vigente = (sesion: Sesion) => sesion.expira * 1000 > Date.now();

export function obtenerSesion(): Sesion | null {
  try {
    const token = window.sessionStorage.getItem(CLAVE);
    const sesion = token ? crearSesion(token) : null;
    if (sesion && vigente(sesion)) return sesion;
    if (token) window.sessionStorage.removeItem(CLAVE);
  } catch {
    // sessionStorage no disponible: la sesión no se conserva al recargar
  }
  return memoria && vigente(memoria) ? memoria : null;
}

export function guardarSesion(sesion: Sesion) {
  memoria = sesion;
  try {
    window.sessionStorage.setItem(CLAVE, sesion.token);
  } catch {
    // se conserva solo en memoria
  }
  window.dispatchEvent(new Event(EVENTO));
}

export function cerrarSesion() {
  memoria = null;
  try {
    window.sessionStorage.removeItem(CLAVE);
  } catch {
    // nada que borrar
  }
  window.dispatchEvent(new Event(EVENTO));
}

export function alCambiarSesion(funcion: () => void) {
  window.addEventListener(EVENTO, funcion);
  return () => window.removeEventListener(EVENTO, funcion);
}
