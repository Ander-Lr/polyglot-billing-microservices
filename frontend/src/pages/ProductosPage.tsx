import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { productosApi } from '../api/servicios';
import { textoDeError } from '../api/http';
import type { DatosProducto, Producto } from '../api/tipos';
import { Campo } from '../components/Campo';
import { useNotificar } from '../components/Notificaciones';
import { useSesion } from '../auth/ContextoSesion';
import { formatoMoneda } from '../utils/formato';
import { sinErrores, validarProducto, type Errores, type FormProducto } from '../utils/validaciones';

const FORM_VACIO: FormProducto = { nombre: '', descripcion: '', precio: '', stock: '' };

export function ProductosPage() {
  const notificar = useNotificar();
  // USUARIO solo consulta productos; registrar, editar y eliminar es del ADMINISTRADOR
  const { esAdministrador } = useSesion();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [form, setForm] = useState<FormProducto>(FORM_VACIO);
  const [errores, setErrores] = useState<Errores<FormProducto>>({});
  const [editando, setEditando] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [codigoBuscado, setCodigoBuscado] = useState('');
  const [consultado, setConsultado] = useState<Producto | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setProductos(await productosApi.listar());
    } catch (error) {
      notificar('error', `No se pudieron cargar los productos: ${textoDeError(error)}`);
    } finally {
      setCargando(false);
    }
  }, [notificar]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const cambiar = (campo: keyof FormProducto, valor: string) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actual) => ({ ...actual, [campo]: undefined }));
  };

  const limpiar = () => {
    setForm(FORM_VACIO);
    setErrores({});
    setEditando(null);
  };

  const editar = (producto: Producto) => {
    setEditando(producto.codigo);
    setErrores({});
    setForm({
      nombre: producto.nombre,
      descripcion: producto.descripcion,
      precio: String(producto.precio),
      stock: String(producto.stock),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    const encontrados = validarProducto(form);
    setErrores(encontrados);
    if (!sinErrores(encontrados)) return;

    const datos: DatosProducto = {
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim(),
      precio: Number(form.precio),
      stock: Number(form.stock),
    };

    setGuardando(true);
    try {
      if (editando === null) {
        const creado = await productosApi.crear(datos);
        notificar('exito', `Producto "${creado.nombre}" registrado con el código ${creado.codigo}`);
      } else {
        const actualizado = await productosApi.actualizar(editando, datos);
        notificar('exito', 'Producto actualizado correctamente');
        if (consultado?.codigo === actualizado.codigo) setConsultado(actualizado);
      }
      limpiar();
      await cargar();
    } catch (error) {
      notificar('error', textoDeError(error));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (producto: Producto) => {
    if (!window.confirm(`¿Eliminar el producto "${producto.nombre}"?`)) return;
    try {
      await productosApi.eliminar(producto.codigo);
      notificar('exito', 'Producto eliminado correctamente');
      if (editando === producto.codigo) limpiar();
      if (consultado?.codigo === producto.codigo) setConsultado(null);
      await cargar();
    } catch (error) {
      notificar('error', textoDeError(error));
    }
  };

  // Consulta de un producto por su código (GET /api/productos/{codigo})
  const consultar = async (evento: FormEvent) => {
    evento.preventDefault();
    const codigo = Number(codigoBuscado);
    if (!Number.isInteger(codigo) || codigo < 1) {
      notificar('error', 'Ingrese un código de producto válido');
      return;
    }
    try {
      setConsultado(await productosApi.consultar(codigo));
    } catch (error) {
      setConsultado(null);
      notificar('error', textoDeError(error));
    }
  };

  return (
    <div className="pagina">
      {esAdministrador && (
      <section className="tarjeta">
        <h2>{editando === null ? 'Registrar producto' : `Actualizar producto #${editando}`}</h2>
        <form className="formulario" onSubmit={guardar} noValidate>
          <Campo etiqueta="Nombre *" name="nombre" value={form.nombre} error={errores.nombre}
            onChange={(e) => cambiar('nombre', e.target.value)} maxLength={20} autoComplete="off" />
          <Campo etiqueta="Descripción *" name="descripcion" value={form.descripcion} error={errores.descripcion}
            onChange={(e) => cambiar('descripcion', e.target.value)} maxLength={100} autoComplete="off" />
          <Campo etiqueta="Precio (USD) *" name="precio" type="number" min="0" step="0.01" value={form.precio}
            error={errores.precio} onChange={(e) => cambiar('precio', e.target.value)} />
          <Campo etiqueta="Stock *" name="stock" type="number" min="0" step="1" value={form.stock}
            error={errores.stock} onChange={(e) => cambiar('stock', e.target.value)} />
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
      )}

      <section className="tarjeta">
        <h2>Consultar producto</h2>
        <form className="consulta" onSubmit={consultar}>
          <input className="buscador" type="number" min="1" placeholder="Código del producto" value={codigoBuscado}
            onChange={(e) => setCodigoBuscado(e.target.value)} aria-label="Código del producto" />
          <button type="submit" className="boton">Consultar</button>
        </form>
        {consultado && (
          <dl className="ficha">
            <div><dt>Código</dt><dd>{consultado.codigo}</dd></div>
            <div><dt>Nombre</dt><dd>{consultado.nombre}</dd></div>
            <div><dt>Descripción</dt><dd>{consultado.descripcion}</dd></div>
            <div><dt>Precio</dt><dd>{formatoMoneda(consultado.precio)}</dd></div>
            <div><dt>Stock</dt><dd>{consultado.stock}</dd></div>
          </dl>
        )}
      </section>

      <section className="tarjeta">
        <h2>Productos registrados</h2>
        {cargando ? (
          <p className="vacio">Cargando…</p>
        ) : productos.length === 0 ? (
          <p className="vacio">Aún no hay productos registrados.</p>
        ) : (
          <div className="tabla__contenedor">
            <table className="tabla">
              <thead>
                <tr><th>Código</th><th>Nombre</th><th>Descripción</th><th className="numero">Precio</th><th className="numero">Stock</th>{esAdministrador && <th aria-label="Acciones" />}</tr>
              </thead>
              <tbody>
                {productos.map((producto) => (
                  <tr key={producto.codigo} className={editando === producto.codigo ? 'tabla__fila--activa' : undefined}>
                    <td className="numero">{producto.codigo}</td>
                    <td>{producto.nombre}</td>
                    <td>{producto.descripcion}</td>
                    <td className="numero">{formatoMoneda(producto.precio)}</td>
                    <td className="numero">{producto.stock}</td>
                    {esAdministrador && (
                      <td className="acciones">
                        <button type="button" className="boton boton--pequeno" onClick={() => editar(producto)}>Editar</button>
                        <button type="button" className="boton boton--pequeno boton--peligro" onClick={() => eliminar(producto)}>Eliminar</button>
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
