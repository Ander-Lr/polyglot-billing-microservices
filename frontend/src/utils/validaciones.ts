// Validaciones de formularios. Replican las reglas del backend para avisar al usuario
// antes de enviar; el backend vuelve a validar siempre.

export type Errores<T> = Partial<Record<keyof T, string>>;

export interface FormCliente {
  nombre: string;
  direccion: string;
  telefono: string;
}

export interface FormProducto {
  nombre: string;
  descripcion: string;
  precio: string;
  stock: string;
}

const PATRON_NOMBRE = /^\p{L}[\p{L}\p{M}]*(?:[ '’-]\p{L}[\p{L}\p{M}]*)*$/u;

export function validarCliente(form: FormCliente): Errores<FormCliente> {
  const errores: Errores<FormCliente> = {};
  const nombre = form.nombre.trim();
  const direccion = form.direccion.trim();
  const telefono = form.telefono.trim();

  if (!nombre) {
    errores.nombre = 'El nombre es obligatorio';
  } else if (nombre.length < 2 || nombre.length > 80 || !PATRON_NOMBRE.test(nombre)) {
    errores.nombre = 'De 2 a 80 caracteres; solo letras, espacios, guiones o apóstrofos';
  }
  if (direccion && (direccion.length < 3 || direccion.length > 150)) {
    errores.direccion = 'La dirección debe tener de 3 a 150 caracteres';
  }
  if (telefono && !/^\d{10}$/.test(telefono)) {
    errores.telefono = 'El teléfono debe tener exactamente 10 dígitos';
  }
  return errores;
}

export function validarProducto(form: FormProducto): Errores<FormProducto> {
  const errores: Errores<FormProducto> = {};
  const nombre = form.nombre.trim();
  const descripcion = form.descripcion.trim();
  const precio = Number(form.precio);
  const stock = Number(form.stock);

  if (!nombre) errores.nombre = 'El nombre es obligatorio';
  else if (nombre.length > 20) errores.nombre = 'Máximo 20 caracteres';

  if (!descripcion) errores.descripcion = 'La descripción es obligatoria';
  else if (descripcion.length > 100) errores.descripcion = 'Máximo 100 caracteres';

  if (form.precio.trim() === '' || !Number.isFinite(precio)) errores.precio = 'Ingrese un precio válido';
  else if (precio < 0) errores.precio = 'El precio no puede ser negativo';

  if (form.stock.trim() === '' || !Number.isInteger(stock)) errores.stock = 'El stock debe ser un número entero';
  else if (stock < 0) errores.stock = 'El stock no puede ser negativo';

  return errores;
}

export const sinErrores = (errores: object) => Object.keys(errores).length === 0;
