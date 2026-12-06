import { http } from './http';
import type { Cliente, DatosCliente, DatosProducto, Factura, NuevaFactura, Producto } from './tipos';

// Servicio Cliente (Bun + Fastify) -> /api/clientes
export const clientesApi = {
  listar: () => http.get<Cliente[]>('/clientes'),
  crear: (datos: DatosCliente) => http.post<Cliente>('/clientes', datos),
  actualizar: (codigo: number, datos: DatosCliente) => http.put<Cliente>(`/clientes/${codigo}`, datos),
  eliminar: (codigo: number) => http.delete<{ mensaje: string }>(`/clientes/${codigo}`),
};

// Servicio Producto (Python + FastAPI) -> /api/productos
export const productosApi = {
  listar: () => http.get<Producto[]>('/productos'),
  consultar: (codigo: number) => http.get<Producto>(`/productos/${codigo}`),
  crear: (datos: DatosProducto) => http.post<Producto>('/productos', datos),
  actualizar: (codigo: number, datos: Partial<DatosProducto>) => http.patch<Producto>(`/productos/${codigo}`, datos),
  eliminar: (codigo: number) => http.delete<{ mensaje: string }>(`/productos/${codigo}`),
};

// Servicio Factura (NestJS + Prisma + MongoDB) -> /api/facturas
export const facturasApi = {
  listar: () => http.get<Factura[]>('/facturas'),
  consultar: (codigo: string) => http.get<Factura>(`/facturas/${encodeURIComponent(codigo)}`),
  crear: (datos: NuevaFactura) => http.post<Factura>('/facturas', datos),
  eliminar: (codigo: string) => http.delete<{ mensaje: string }>(`/facturas/${encodeURIComponent(codigo)}`),
};
