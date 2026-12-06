// Formas de los datos que devuelven los microservicios a través del API Gateway

export interface Cliente {
  codigo: number;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
}

export interface DatosCliente {
  nombre: string;
  direccion?: string;
  telefono?: string;
}

export interface Producto {
  codigo: number;
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number;
}

export type DatosProducto = Omit<Producto, 'codigo'>;

export interface DetalleFactura {
  codigo: number;
  cod_producto: number;
  cantidad: number;
  subtotal: number;
}

export interface Factura {
  codigo: string;
  fecha: string;
  cod_cliente: number;
  total: number;
  descuento: number;
  iva: number;
  total_a_pagar: number;
  detalles: DetalleFactura[];
}

export interface NuevaFactura {
  codigo: string;
  fecha: string;
  cod_cliente: number;
  descuento: number;
  detalles: Array<Pick<DetalleFactura, 'codigo' | 'cod_producto' | 'cantidad'>>;
}

export interface RespuestaLogin {
  token: string;
  tipo: 'Bearer';
  expiraEn: number;
  usuario: string;
  rol: 'ADMINISTRADOR' | 'USUARIO';
}
