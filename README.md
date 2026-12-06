# Microservicios

| Servicio | Tecnología | Puerto | Base de datos |
|---|---|---|---|
| frontend | React + Vite, servido con Nginx | 8080 | - |
| api-gateway | Spring Cloud Gateway | 3000 | - |
| servicio-cliente | Bun + Fastify + Sequelize | 3001 | PostgreSQL |
| servicio-productos | Python + FastAPI + SQLAlchemy | 3002 | SQLite |
| servicio-factura | NestJS + Prisma | 3003 | MongoDB |

## Levantar todo con Docker

1. Crear el archivo `.env` con los secretos (no se sube a Git):

   ```powershell
   Copy-Item .env.example .env     # Windows
   cp .env.example .env            # Linux / macOS
   ```

   Abrir `.env` y reemplazar **todas** las contraseñas y el `JWT_SECRET` por valores aleatorios
   (en `.env.example` está el comando para generarlos).

2. Construir y levantar los 7 contenedores con un solo comando:

   ```bash
   docker compose up -d --build
   docker compose ps
   ```

3. Abrir la aplicación en **http://localhost:8080** e iniciar sesión con `ADMIN_USERNAME` / `ADMIN_PASSWORD`
   (rol ADMINISTRADOR) o `USER_USERNAME` / `USER_PASSWORD` (rol USUARIO).

> **Si ya tenían los volúmenes de una versión anterior**, ejecuten **una sola vez** `docker compose down -v`
> antes del paso 2. Las bases ahora usan las credenciales del `.env` (antes `postgres/postgres` y MongoDB sin
> contraseña) y el servicio de productos ya no se ejecuta como root; los volúmenes viejos no tienen esa configuración.

Todas las peticiones pasan por el gateway en `http://localhost:3000` (Postman) o por el frontend en
`http://localhost:8080/api/...`. Todas las rutas `/api/**` exigen el encabezado `Authorization: Bearer <token>`
excepto `POST /api/auth/login`:

| Recurso | Endpoints |
|---|---|
| Autenticación | `POST /api/auth/login` (público), `GET /api/auth/perfil` |
| Clientes | `GET/POST /api/clientes`, `GET/PUT/DELETE /api/clientes/:id` |
| Productos | `GET/POST /api/productos`, `GET/PATCH/DELETE /api/productos/{codigo}` |
| Facturas | `GET/POST /api/facturas`, `GET/PATCH/DELETE /api/facturas/:codigo` |
| Detalles | `POST /api/facturas/:codigo/detalles`, `PATCH/DELETE /api/facturas/:codigo/detalles/:codDetalle` |

Cualquier otra ruta responde con un JSON 404 desde el gateway.

## Seguridad (Paso 19)

| N.º | Medida | Dónde se implementa |
|---|---|---|
| 1 | Autenticación con **JWT** (HS256, expira en 60 min) | Gateway emite y verifica (`api-gateway/.../seguridad`); cada microservicio vuelve a verificar el token |
| 2 | **RBAC** con roles ADMINISTRADOR y USUARIO | Gateway (`ReglasAcceso.java`) y cada microservicio (defensa en profundidad) |
| 3 | **Rate limiting** por IP: 5 logins/min y 100 solicitudes/min | Gateway (`LimitadorSolicitudes.java`), responde 429 con `Retry-After` |
| 5 | **Gestión de secretos** en `.env` (fuera de Git); compose falla si falta uno | `docker-compose.yml`, `.env.example`; MongoDB ahora exige usuario y contraseña |
| 8 | **Auditoría** de eventos de seguridad en JSON | Gateway: `logs/auditoria.log` (volumen `gateway_logs`) y `docker compose logs api-gateway` |
| 9 | **Protección de contenedores y redes** | Usuarios sin root, solo lectura, `cap_drop: ALL`, `no-new-privileges`, límites de memoria, 4 redes aisladas, solo 8080 y 3000 publicados en 127.0.0.1 |
| 11 | **Encabezados HTTP y CORS** | Gateway (CORS con lista blanca, CSP, nosniff, DENY) y Nginx del frontend (CSP) |

Permisos por rol:

| Operación | USUARIO | ADMINISTRADOR |
|---|:---:|:---:|
| Consultar clientes, productos y facturas | ✔ | ✔ |
| Registrar clientes y facturas (y agregar detalles) | ✔ | ✔ |
| Registrar, actualizar o eliminar productos | ✘ | ✔ |
| Actualizar o eliminar clientes y facturas | ✘ | ✔ |

Pruebas de seguridad:

```powershell
# Todas las medidas contra los contenedores levantados (PASA / FALLA por prueba)
powershell -ExecutionPolicy Bypass -File .\pruebas\pruebas-seguridad.ps1

# Pruebas automáticas del gateway (sin instalar Maven: se ejecutan dentro de un contenedor)
docker run --rm -v "${PWD}/api-gateway:/app" -w /app maven:3.9-eclipse-temurin-21 mvn -B test
```

La colección de Postman (`postman/`) tiene la carpeta **0. Autenticacion** (guarda los tokens) y la carpeta
**6. Seguridad** con las pruebas de cada medida. Antes de ejecutarla, completar las variables `adminContrasena` y
`usuarioContrasena` de la colección.

Auditoría:

```bash
docker exec api-gateway tail -n 20 /app/logs/auditoria.log
```

## Diagrama de arquitectura (Paso 21)

Archivo editable: [`diagrama/arquitectura.drawio`](diagrama/arquitectura.drawio) (abrir en https://app.diagrams.net).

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

Cada servicio tiene su `.env.example` con las variables necesarias. Todos necesitan el mismo `JWT_SECRET`.

```bash
cd servicio-cliente && bun install && bun run index.ts
cd servicio-productos && pip install -r requirements.txt && uvicorn main:app --port 3002 --reload
cd servicio-factura && npm install && npm run start:dev
cd api-gateway && ./mvnw spring-boot:run
cd frontend && npm install && npm run dev        # http://localhost:5173
```
