import { useEffect, useState } from 'react';
import { useSesion } from './auth/ContextoSesion';
import { ClientesPage } from './pages/ClientesPage';
import { FacturasPage } from './pages/FacturasPage';
import { LoginPage } from './pages/LoginPage';
import { ProductosPage } from './pages/ProductosPage';

const SECCIONES = {
  clientes: { titulo: 'Clientes', Pagina: ClientesPage },
  productos: { titulo: 'Productos', Pagina: ProductosPage },
  facturas: { titulo: 'Facturas', Pagina: FacturasPage },
} as const;

type Seccion = keyof typeof SECCIONES;

// La sección activa se guarda en la URL (#/clientes) para poder recargar o compartir el enlace
const leerSeccion = (): Seccion => {
  const valor = window.location.hash.replace('#/', '');
  return valor in SECCIONES ? (valor as Seccion) : 'facturas';
};

export function App() {
  const { sesion, salir } = useSesion();
  const [seccion, setSeccion] = useState<Seccion>(leerSeccion);

  useEffect(() => {
    const alCambiar = () => setSeccion(leerSeccion());
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  // Sin sesión válida solo se muestra el inicio de sesión
  if (!sesion) return <LoginPage />;

  const { Pagina } = SECCIONES[seccion];

  return (
    <>
      <header className="cabecera">
        <div className="cabecera__contenido">
          <h1 className="cabecera__titulo">Sistema de Facturación</h1>
          <nav className="navegacion" aria-label="Secciones">
            {(Object.keys(SECCIONES) as Seccion[]).map((clave) => (
              <a key={clave} href={`#/${clave}`} className="navegacion__enlace" aria-current={clave === seccion ? 'page' : undefined}>
                {SECCIONES[clave].titulo}
              </a>
            ))}
          </nav>
          <div className="usuario">
            <span className="usuario__nombre">{sesion.usuario}</span>
            <span className={`usuario__rol usuario__rol--${sesion.rol.toLowerCase()}`}>{sesion.rol}</span>
            <button type="button" className="boton boton--pequeno usuario__salir" onClick={salir}>Cerrar sesión</button>
          </div>
        </div>
      </header>
      <main className="contenido">
        <Pagina />
      </main>
    </>
  );
}
