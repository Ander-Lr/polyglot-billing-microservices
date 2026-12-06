const moneda = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' });

export const formatoMoneda = (valor: number) => moneda.format(valor);

// Las fechas llegan como ISO (2026-12-06T00:00:00.000Z); se muestra solo el día
export const formatoFecha = (valor: string) => {
  const [anio, mes, dia] = valor.slice(0, 10).split('-');
  return dia && mes && anio ? `${dia}/${mes}/${anio}` : valor;
};
