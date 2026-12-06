import { useState, type FormEvent } from 'react';
import { authApi } from '../api/servicios';
import { textoDeError } from '../api/http';
import { crearSesion, guardarSesion } from '../auth/sesion';
import { Campo } from '../components/Campo';

export function LoginPage() {
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const ingresar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!usuario.trim() || !contrasena) {
      setError('Ingrese usuario y contraseña');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const respuesta = await authApi.login(usuario.trim(), contrasena);
      const sesion = crearSesion(respuesta.token);
      if (!sesion) throw new Error('El servidor devolvió un token no válido');
      guardarSesion(sesion);
    } catch (e) {
      setError(textoDeError(e));
      setContrasena('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login">
      <section className="tarjeta login__tarjeta">
        <div>
          <h1 className="login__titulo">Sistema de Facturación</h1>
          <p className="login__subtitulo">Inicie sesión para continuar</p>
        </div>
        <form className="login__formulario" onSubmit={ingresar} noValidate>
          <Campo etiqueta="Usuario" name="usuario" value={usuario} autoComplete="username" maxLength={50}
            onChange={(e) => setUsuario(e.target.value)} autoFocus />
          <Campo etiqueta="Contraseña" name="contrasena" type="password" value={contrasena}
            autoComplete="current-password" maxLength={128} onChange={(e) => setContrasena(e.target.value)} />
          {error && <p className="login__error" role="alert">{error}</p>}
          <button type="submit" className="boton boton--primario" disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </section>
    </div>
  );
}
