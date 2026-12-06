import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { alCambiarSesion, cerrarSesion, obtenerSesion, type Sesion } from './sesion';

interface ValorSesion {
  sesion: Sesion | null;
  esAdministrador: boolean;
  salir: () => void;
}

const Contexto = createContext<ValorSesion>({ sesion: null, esAdministrador: false, salir: () => {} });

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(obtenerSesion);

  useEffect(() => {
    const actualizar = () => setSesion(obtenerSesion());
    const quitar = alCambiarSesion(actualizar);
    // Cierra la sesión automáticamente cuando el token expira
    const intervalo = window.setInterval(actualizar, 30_000);
    return () => {
      quitar();
      window.clearInterval(intervalo);
    };
  }, []);

  const valor: ValorSesion = {
    sesion,
    esAdministrador: sesion?.rol === 'ADMINISTRADOR',
    salir: cerrarSesion,
  };
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useSesion = () => useContext(Contexto);
