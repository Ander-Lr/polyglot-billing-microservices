import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { clientesApi } from '../api/servicios';
import { textoDeError } from '../api/http';
import type { Cliente, DatosCliente } from '../api/tipos';
import { Campo } from '../components/Campo';
import { useNotificar } from '../components/Notificaciones';
import { useSesion } from '../auth/ContextoSesion';
import { sinErrores, validarCliente, type Errores, type FormCliente } from '../utils/validaciones';

const FORM_VACIO: FormCliente = { nombre: '', direccion: '', telefono: '' };

export function ClientesPage() {
  const notificar = useNotificar();
  // USUARIO consulta y registra clientes; solo ADMINISTRADOR puede editarlos o eliminarlos
  const { esAdministrador } = useSesion();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [form, setForm] = useState<FormCliente>(FORM_VACIO);
  const [errores, setErrores] = useState<Errores<FormCliente>>({});
  const [editando, setEditando] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [filtro, setFiltro] = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setClientes(await clientesApi.listar());
    } catch (error) {
      notificar('error', `No se pudieron cargar los clientes: ${textoDeError(error)}`);
    } finally {
      setCargando(false);
    }
  }, [notificar]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const cambiar = (campo: keyof FormCliente, valor: string) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actual) => ({ ...actual, [campo]: undefined }));
  };

  const limpiar = () => {
    setForm(FORM_VACIO);
    setErrores({});
    setEditando(null);
  };

  const editar = (cliente: Cliente) => {
    setEditando(cliente.codigo);
    setErrores({});
    setForm({ nombre: cliente.nombre, direccion: cliente.direccion ?? '', telefono: cliente.telefono ?? '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    const encontrados = validarCliente(form);
    setErrores(encontrados);
    if (!sinErrores(encontrados)) return;

    // Solo se envían los campos con valor: el servicio rechaza campos vacíos o desconocidos
    const datos: DatosCliente = { nombre: form.nombre.trim() };
    if (form.direccion.trim()) datos.direccion = form.direccion.trim();
    if (form.telefono.trim()) datos.telefono = form.telefono.trim();

    setGuardando(true);
    try {
      if (editando === null) {
        const creado = await clientesApi.crear(datos);
        notificar('exito', `Cliente "${creado.nombre}" registrado con el código ${creado.codigo}`);
      } else {
        await clientesApi.actualizar(editando, datos);
        notificar('exito', 'Cliente actualizado correctamente');
      }
      limpiar();
      await cargar();
    } catch (error) {
      notificar('error', textoDeError(error));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (cliente: Cliente) => {
    if (!window.confirm(`¿Eliminar al cliente "${cliente.nombre}"?`)) return;
    try {
      await clientesApi.eliminar(cliente.codigo);
      notificar('exito', 'Cliente eliminado correctamente');
      if (editando === cliente.codigo) limpiar();
      await cargar();
    } catch (error) {
      notificar('error', textoDeError(error));
    }
  };

  const texto = filtro.trim().toLowerCase();
  const visibles = texto
    ? clientes.filter((c) => c.nombre.toLowerCase().includes(texto) || String(c.codigo) === texto)
    : clientes;

  return (
    <div className="pagina">
      <section className="tarjeta">
        <h2>{editando === null ? 'Registrar cliente' : `Actualizar cliente #${editando}`}</h2>
        <form className="formulario" onSubmit={guardar} noValidate>
          <Campo etiqueta="Nombre *" name="nombre" value={form.nombre} error={errores.nombre}
            onChange={(e) => cambiar('nombre', e.target.value)} maxLength={80} autoComplete="off" />
          <Campo etiqueta="Dirección" name="direccion" value={form.direccion} error={errores.direccion}
            onChange={(e) => cambiar('direccion', e.target.value)} maxLength={150} autoComplete="off" />
          <Campo etiqueta="Teléfono" name="telefono" value={form.telefono} error={errores.telefono}
            onChange={(e) => cambiar('telefono', e.target.value.replace(/\D/g, ''))} inputMode="numeric"
            maxLength={10} placeholder="0991234567" autoComplete="off" />
          <div className="formulario__acciones">
            <button type="submit" className="boton boton--primario" disabled={guardando}>
              {guardando ? 'Guardando…' : editando === null ? 'Registrar' : 'Guardar cambios'}
            </button>
            {editando !== null && (
              <button type="button" className="boton" onClick={limpiar}>Cancelar</button>
            )}
          </div>
        </form>
      </section>

      <section className="tarjeta">
        <div className="tarjeta__cabecera">
          <h2>Clientes registrados</h2>
          <input className="buscador" type="search" placeholder="Buscar por nombre o código" value={filtro}
            onChange={(e) => setFiltro(e.target.value)} aria-label="Buscar clientes" />
        </div>
        {cargando ? (
          <p className="vacio">Cargando…</p>
        ) : visibles.length === 0 ? (
          <p className="vacio">{clientes.length === 0 ? 'Aún no hay clientes registrados.' : 'Ningún cliente coincide con la búsqueda.'}</p>
        ) : (
          <div className="tabla__contenedor">
            <table className="tabla">
              <thead>
                <tr><th>Código</th><th>Nombre</th><th>Dirección</th><th>Teléfono</th>{esAdministrador && <th aria-label="Acciones" />}</tr>
              </thead>
              <tbody>
                {visibles.map((cliente) => (
                  <tr key={cliente.codigo} className={editando === cliente.codigo ? 'tabla__fila--activa' : undefined}>
                    <td className="numero">{cliente.codigo}</td>
                    <td>{cliente.nombre}</td>
                    <td>{cliente.direccion ?? '—'}</td>
                    <td>{cliente.telefono ?? '—'}</td>
                    {esAdministrador && (
                      <td className="acciones">
                        <button type="button" className="boton boton--pequeno" onClick={() => editar(cliente)}>Editar</button>
                        <button type="button" className="boton boton--pequeno boton--peligro" onClick={() => eliminar(cliente)}>Eliminar</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
