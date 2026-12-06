import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { clientesApi, facturasApi, productosApi } from '../api/servicios';
import { textoDeError } from '../api/http';
import type { Cliente, Factura, Producto } from '../api/tipos';
import { Modal } from '../components/Modal';
import { useNotificar } from '../components/Notificaciones';
import { useSesion } from '../auth/ContextoSesion';
import { calcularTotales, generarCodigoFactura, hoyISO, subtotalDe, type LineaFactura, type Totales } from '../utils/factura';
import { formatoFecha, formatoMoneda } from '../utils/formato';

interface ErroresFactura {
  codigo?: string;
  fecha?: string;
  cliente?: string;
  lineas?: string;
  descuento?: string;
}

export function FacturasPage() {
  const notificar = useNotificar();
  // Ambos roles registran y consultan facturas; solo ADMINISTRADOR puede eliminarlas
  const { esAdministrador } = useSesion();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [cargando, setCargando] = useState(true);

  // Formulario de nueva factura
  const [codigo, setCodigo] = useState(generarCodigoFactura);
  const [fecha, setFecha] = useState(hoyISO);
  const [codCliente, setCodCliente] = useState('');
  const [codProducto, setCodProducto] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [descuento, setDescuento] = useState('0');
  const [lineas, setLineas] = useState<LineaFactura[]>([]);
  const [errores, setErrores] = useState<ErroresFactura>({});
  const [errorLinea, setErrorLinea] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [detalle, setDetalle] = useState<Factura | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const [c, p, f] = await Promise.allSettled([clientesApi.listar(), productosApi.listar(), facturasApi.listar()]);
    if (c.status === 'fulfilled') setClientes(c.value);
    if (p.status === 'fulfilled') setProductos(p.value);
    if (f.status === 'fulfilled') setFacturas(f.value);
    const fallo = [c, p, f].find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (fallo) notificar('error', `Algunos datos no se pudieron cargar: ${textoDeError(fallo.reason)}`);
    setCargando(false);
  }, [notificar]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const nombreCliente = useMemo(() => new Map(clientes.map((c) => [c.codigo, c.nombre])), [clientes]);
  const nombreProducto = useMemo(() => new Map(productos.map((p) => [p.codigo, p.nombre])), [productos]);

  const montoDescuento = Number(descuento) || 0;
  const totales: Totales = calcularTotales(lineas, montoDescuento);

  const agregarLinea = () => {
    const producto = productos.find((p) => p.codigo === Number(codProducto));
    const unidades = Number(cantidad);
    if (!producto) {
      setErrorLinea('Seleccione un producto');
      return;
    }
    if (!Number.isInteger(unidades) || unidades < 1) {
      setErrorLinea('La cantidad debe ser un entero mayor que cero');
      return;
    }
    const yaAgregadas = lineas.find((l) => l.cod_producto === producto.codigo)?.cantidad ?? 0;
    if (yaAgregadas + unidades > producto.stock) {
      setErrorLinea(`Stock insuficiente: quedan ${producto.stock} unidades de "${producto.nombre}"`);
      return;
    }

    setErrorLinea('');
    setErrores((actual) => ({ ...actual, lineas: undefined }));
    // Si el producto ya está en la factura, se suman las cantidades
    setLineas((actual) =>
      yaAgregadas
        ? actual.map((l) => (l.cod_producto === producto.codigo ? { ...l, cantidad: l.cantidad + unidades } : l))
        : [...actual, { cod_producto: producto.codigo, nombre: producto.nombre, precio: producto.precio, cantidad: unidades }],
    );
    setCodProducto('');
    setCantidad('1');
  };

  const cambiarCantidad = (codProd: number, valor: string) => {
    const unidades = Number(valor);
    if (!Number.isInteger(unidades) || unidades < 1) return;
    setLineas((actual) => actual.map((l) => (l.cod_producto === codProd ? { ...l, cantidad: unidades } : l)));
  };

  const quitarLinea = (codProd: number) => {
    setLineas((actual) => actual.filter((l) => l.cod_producto !== codProd));
  };

  const reiniciar = () => {
    setCodigo(generarCodigoFactura());
    setFecha(hoyISO());
    setCodCliente('');
    setCodProducto('');
    setCantidad('1');
    setDescuento('0');
    setLineas([]);
    setErrores({});
    setErrorLinea('');
  };

  const validar = (): ErroresFactura => {
    const encontrados: ErroresFactura = {};
    if (!codigo.trim()) encontrados.codigo = 'El código de la factura es obligatorio';
    if (!fecha) encontrados.fecha = 'Seleccione la fecha';
    if (!codCliente) encontrados.cliente = 'Seleccione un cliente';
    if (lineas.length === 0) encontrados.lineas = 'Agregue al menos un producto';
    if (!Number.isFinite(Number(descuento)) || montoDescuento < 0) {
      encontrados.descuento = 'El descuento no puede ser negativo';
    } else if (montoDescuento > totales.total + totales.iva) {
      encontrados.descuento = 'El descuento no puede superar el total con IVA';
    }
    return encontrados;
  };

  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    const encontrados = validar();
    setErrores(encontrados);
    if (Object.keys(encontrados).length) return;

    setGuardando(true);
    try {
      const creada = await facturasApi.crear({
        codigo: codigo.trim(),
        fecha,
        cod_cliente: Number(codCliente),
        descuento: montoDescuento,
        detalles: lineas.map((l, i) => ({ codigo: i + 1, cod_producto: l.cod_producto, cantidad: l.cantidad })),
      });
      notificar('exito', `Factura ${creada.codigo} registrada. Total a pagar: ${formatoMoneda(creada.total_a_pagar)}`);
      reiniciar();
      setFacturas(await facturasApi.listar());
    } catch (error) {
      notificar('error', textoDeError(error));
    } finally {
      setGuardando(false);
    }
  };

  const verDetalle = async (codigoFactura: string) => {
    try {
      setDetalle(await facturasApi.consultar(codigoFactura));
    } catch (error) {
      notificar('error', textoDeError(error));
    }
  };

  const eliminar = async (factura: Factura) => {
    if (!window.confirm(`¿Eliminar la factura ${factura.codigo}?`)) return;
    try {
      await facturasApi.eliminar(factura.codigo);
      notificar('exito', 'Factura eliminada correctamente');
      setFacturas((actual) => actual.filter((f) => f.codigo !== factura.codigo));
    } catch (error) {
      notificar('error', textoDeError(error));
    }
  };

  const productoSeleccionado = productos.find((p) => p.codigo === Number(codProducto));

  return (
    <div className="pagina">
      <section className="tarjeta">
        <h2>Nueva factura</h2>
        <form className="factura" onSubmit={guardar} noValidate>
          <div className="formulario">
            <div className="campo">
              <label htmlFor="codigo">Código *</label>
              <input id="codigo" value={codigo} onChange={(e) => setCodigo(e.target.value)} aria-invalid={Boolean(errores.codigo)} />
              {errores.codigo && <span className="campo__error">{errores.codigo}</span>}
            </div>
            <div className="campo">
              <label htmlFor="fecha">Fecha *</label>
              <input id="fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-invalid={Boolean(errores.fecha)} />
              {errores.fecha && <span className="campo__error">{errores.fecha}</span>}
            </div>
            <div className="campo campo--ancho">
              <label htmlFor="cliente">Cliente *</label>
              <select id="cliente" value={codCliente} aria-invalid={Boolean(errores.cliente)}
                onChange={(e) => { setCodCliente(e.target.value); setErrores((a) => ({ ...a, cliente: undefined })); }}>
                <option value="">— Seleccione un cliente —</option>
                {clientes.map((c) => (
                  <option key={c.codigo} value={c.codigo}>{c.codigo} · {c.nombre}</option>
                ))}
              </select>
              {errores.cliente && <span className="campo__error">{errores.cliente}</span>}
            </div>
          </div>

          <fieldset className="lineas">
            <legend>Productos</legend>
            <div className="lineas__agregar">
              <div className="campo campo--ancho">
                <label htmlFor="producto">Producto</label>
                <select id="producto" value={codProducto} onChange={(e) => { setCodProducto(e.target.value); setErrorLinea(''); }}>
                  <option value="">— Seleccione un producto —</option>
                  {productos.map((p) => (
                    <option key={p.codigo} value={p.codigo} disabled={p.stock === 0}>
                      {p.nombre} · {formatoMoneda(p.precio)} · stock {p.stock}
                    </option>
                  ))}
                </select>
              </div>
              <div className="campo campo--corto">
                <label htmlFor="cantidad">Cantidad</label>
                <input id="cantidad" type="number" min="1" step="1" value={cantidad}
                  max={productoSeleccionado?.stock} onChange={(e) => { setCantidad(e.target.value); setErrorLinea(''); }} />
              </div>
              <button type="button" className="boton" onClick={agregarLinea}>Agregar</button>
            </div>
            {(errorLinea || errores.lineas) && <span className="campo__error">{errorLinea || errores.lineas}</span>}

            {lineas.length > 0 && (
              <div className="tabla__contenedor">
                <table className="tabla">
                  <thead>
                    <tr><th>Producto</th><th className="numero">Precio unit.</th><th className="numero">Cantidad</th><th className="numero">Subtotal</th><th aria-label="Acciones" /></tr>
                  </thead>
                  <tbody>
                    {lineas.map((l) => (
                      <tr key={l.cod_producto}>
                        <td>{l.nombre}</td>
                        <td className="numero">{formatoMoneda(l.precio)}</td>
                        <td className="numero">
                          <input className="cantidad" type="number" min="1" step="1" value={l.cantidad}
                            aria-label={`Cantidad de ${l.nombre}`} onChange={(e) => cambiarCantidad(l.cod_producto, e.target.value)} />
                        </td>
                        <td className="numero">{formatoMoneda(subtotalDe(l))}</td>
                        <td className="acciones">
                          <button type="button" className="boton boton--pequeno boton--peligro" onClick={() => quitarLinea(l.cod_producto)}>Quitar</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </fieldset>

          <div className="factura__pie">
            <div className="campo campo--corto">
              <label htmlFor="descuento">Descuento (USD)</label>
              <input id="descuento" type="number" min="0" step="0.01" value={descuento}
                onChange={(e) => { setDescuento(e.target.value); setErrores((a) => ({ ...a, descuento: undefined })); }}
                aria-invalid={Boolean(errores.descuento)} />
              {errores.descuento && <span className="campo__error">{errores.descuento}</span>}
            </div>
            <Resumen totales={totales} />
          </div>

          <div className="formulario__acciones">
            <button type="submit" className="boton boton--primario" disabled={guardando}>
              {guardando ? 'Registrando…' : 'Registrar factura'}
            </button>
            <button type="button" className="boton" onClick={reiniciar}>Limpiar</button>
          </div>
        </form>
      </section>

      <section className="tarjeta">
        <h2>Facturas registradas</h2>
        {cargando ? (
          <p className="vacio">Cargando…</p>
        ) : facturas.length === 0 ? (
          <p className="vacio">Aún no hay facturas registradas.</p>
        ) : (
          <div className="tabla__contenedor">
            <table className="tabla">
              <thead>
                <tr><th>Código</th><th>Fecha</th><th>Cliente</th><th className="numero">Productos</th><th className="numero">Total a pagar</th><th aria-label="Acciones" /></tr>
              </thead>
              <tbody>
                {facturas.map((f) => (
                  <tr key={f.codigo}>
                    <td>{f.codigo}</td>
                    <td>{formatoFecha(f.fecha)}</td>
                    <td>{nombreCliente.get(f.cod_cliente) ?? `Cliente #${f.cod_cliente}`}</td>
                    <td className="numero">{f.detalles?.length ?? 0}</td>
                    <td className="numero">{formatoMoneda(f.total_a_pagar)}</td>
                    <td className="acciones">
                      <button type="button" className="boton boton--pequeno" onClick={() => verDetalle(f.codigo)}>Ver detalle</button>
                      {esAdministrador && (
                        <button type="button" className="boton boton--pequeno boton--peligro" onClick={() => eliminar(f)}>Eliminar</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detalle && (
        <Modal titulo={`Factura ${detalle.codigo}`} onCerrar={() => setDetalle(null)}>
          <dl className="ficha">
            <div><dt>Fecha</dt><dd>{formatoFecha(detalle.fecha)}</dd></div>
            <div><dt>Cliente</dt><dd>{nombreCliente.get(detalle.cod_cliente) ?? '—'} (código {detalle.cod_cliente})</dd></div>
          </dl>
          <div className="tabla__contenedor">
            <table className="tabla">
              <thead>
                <tr><th>#</th><th>Producto</th><th className="numero">Cantidad</th><th className="numero">Precio unit.</th><th className="numero">Subtotal</th></tr>
              </thead>
              <tbody>
                {(detalle.detalles ?? []).map((d) => (
                  <tr key={d.codigo}>
                    <td className="numero">{d.codigo}</td>
                    <td>{nombreProducto.get(d.cod_producto) ?? `Producto #${d.cod_producto}`}</td>
                    <td className="numero">{d.cantidad}</td>
                    <td className="numero">{formatoMoneda(d.subtotal / d.cantidad)}</td>
                    <td className="numero">{formatoMoneda(d.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Resumen totales={detalle} />
        </Modal>
      )}
    </div>
  );
}

function Resumen({ totales }: { totales: Totales }) {
  return (
    <dl className="resumen">
      <div><dt>Subtotal</dt><dd>{formatoMoneda(totales.total)}</dd></div>
      <div><dt>IVA (15 %)</dt><dd>{formatoMoneda(totales.iva)}</dd></div>
      <div><dt>Descuento</dt><dd>− {formatoMoneda(totales.descuento)}</dd></div>
      <div className="resumen__total"><dt>Total a pagar</dt><dd>{formatoMoneda(totales.total_a_pagar)}</dd></div>
    </dl>
  );
}
