import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ProveedorNotificaciones } from './components/Notificaciones';
import { ProveedorSesion } from './auth/ContextoSesion';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProveedorSesion>
      <ProveedorNotificaciones>
        <App />
      </ProveedorNotificaciones>
    </ProveedorSesion>
  </StrictMode>,
);
