import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

type Tipo = 'exito' | 'error';

interface Notificacion {
  id: number;
  tipo: Tipo;
  texto: string;
}

type Notificar = (tipo: Tipo, texto: string) => void;

const ContextoNotificaciones = createContext<Notificar>(() => {});

let siguienteId = 1;

// Mensajes que informan al usuario del resultado de cada operación
export function ProveedorNotificaciones({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Notificacion[]>([]);

  const cerrar = useCallback((id: number) => {
    setLista((actual) => actual.filter((n) => n.id !== id));
  }, []);

  const notificar = useCallback<Notificar>((tipo, texto) => {
    const id = siguienteId++;
    setLista((actual) => [...actual, { id, tipo, texto }]);
    window.setTimeout(() => cerrar(id), tipo === 'error' ? 7000 : 4000);
  }, [cerrar]);

  return (
    <ContextoNotificaciones.Provider value={notificar}>
      {children}
      <div className="notificaciones" role="status" aria-live="polite">
        {lista.map((n) => (
          <div key={n.id} className={`notificacion notificacion--${n.tipo}`}>
            <span>{n.texto}</span>
            <button type="button" className="notificacion__cerrar" onClick={() => cerrar(n.id)} aria-label="Cerrar mensaje">
              ×
            </button>
          </div>
        ))}
      </div>
    </ContextoNotificaciones.Provider>
  );
}

export const useNotificar = () => useContext(ContextoNotificaciones);
