import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ProveedorNotificaciones } from './components/Notificaciones';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProveedorNotificaciones>
      <App />
    </ProveedorNotificaciones>
  </StrictMode>,
);
