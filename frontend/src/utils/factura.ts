// Cálculo de la factura en el navegador para mostrar los valores al instante.
// Usa las mismas reglas que servicio-factura (IVA 15 %, redondeo a centavos);
// el servidor recalcula todo con el precio real del producto al guardar.

export const IVA = 0.15;

export const redondear = (valor: number) => Math.round(valor * 100) / 100;

export interface LineaFactura {
  cod_producto: number;
  nombre: string;
  precio: number;
  cantidad: number;
}

export interface Totales {
  total: number;
  iva: number;
  descuento: number;
  total_a_pagar: number;
}

export const subtotalDe = (linea: LineaFactura) => redondear(linea.precio * linea.cantidad);

export function calcularTotales(lineas: LineaFactura[], descuento: number): Totales {
  const total = redondear(lineas.reduce((suma, linea) => suma + subtotalDe(linea), 0));
  const iva = redondear(total * IVA);
  return { total, iva, descuento, total_a_pagar: redondear(total + iva - descuento) };
}

export function generarCodigoFactura(fecha = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `FAC-${fecha.getFullYear()}${dos(fecha.getMonth() + 1)}${dos(fecha.getDate())}-${dos(fecha.getHours())}${dos(fecha.getMinutes())}${dos(fecha.getSeconds())}`;
}

export function hoyISO(): string {
  const fecha = new Date();
  fecha.setMinutes(fecha.getMinutes() - fecha.getTimezoneOffset());
  return fecha.toISOString().slice(0, 10);
}
