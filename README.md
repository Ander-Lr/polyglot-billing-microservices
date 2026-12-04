# Microservicios

| Servicio | Tecnología | Puerto | Base de datos |
|---|---|---|---|
| api-gateway | Spring Cloud Gateway | 3000 | - |
| servicio-cliente | Bun + Fastify + Sequelize | 3001 | PostgreSQL |
| servicio-productos | Python + FastAPI + SQLAlchemy | 3002 | SQLite |
| servicio-factura | NestJS + Prisma | 3003 | MongoDB |

## Levantar todo con Docker

```bash
docker compose up -d --build
```

Todas las peticiones pasan por el gateway en `http://localhost:3000`:

| Recurso | Endpoints |
|---|---|
| Clientes | `GET/POST /api/clientes`, `GET/PUT/DELETE /api/clientes/:id` |
| Productos | `GET/POST /api/productos`, `GET/PATCH/DELETE /api/productos/{codigo}` |
| Facturas | `GET/POST /api/facturas`, `GET/PATCH/DELETE /api/facturas/:codigo` |
| Detalles | `POST /api/facturas/:codigo/detalles`, `PATCH/DELETE /api/facturas/:codigo/detalles/:codDetalle` |

Cualquier otra ruta responde con un JSON 404 desde el gateway.

## Ejemplos

```json
// POST /api/clientes
{ "nombre": "Ana", "direccion": "Quito", "telefono": "0991234567" }

// POST /api/productos
{ "nombre": "Laptop", "descripcion": "HP", "precio": 850.5, "stock": 10 }

// POST /api/facturas  (subtotal, total, iva 15% y total_a_pagar se calculan solos)
{
  "codigo": "F-001",
  "fecha": "2026-11-26",
  "cod_cliente": 1,
  "descuento": 0,
  "detalles": [{ "codigo": 1, "cod_producto": 1, "cantidad": 2 }]
}
```

## Ejecutar un servicio sin Docker

Cada servicio tiene su `.env.example` con las variables necesarias.

```bash
cd servicio-cliente && bun install && bun run index.ts
cd servicio-productos && pip install -r requirements.txt && uvicorn main:app --port 3002 --reload
cd servicio-factura && npm install && npm run start:dev
cd api-gateway && ./mvnw spring-boot:run
```
