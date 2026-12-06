# Frontend: Sistema de Facturación

Aplicación web en **React + TypeScript + Vite** para gestionar clientes, productos y facturas.
Consume **exclusivamente** el API Gateway: todas las peticiones van a rutas relativas `/api/...`.

## Ejecutar en desarrollo

Requiere el API Gateway en `http://localhost:3000` (por ejemplo, con `docker compose up -d` en la carpeta principal).

```bash
npm install
npm run dev        # http://localhost:5173
```

El servidor de desarrollo reenvía `/api` al gateway (ver `vite.config.ts`). Para usar otra dirección, copie
`.env.example` como `.env` y cambie `GATEWAY_URL`.

## Compilar

```bash
npm run build      # verifica tipos y genera dist/
```

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/api` | Cliente HTTP único (`http.ts`), tipos de datos y funciones por microservicio |
| `src/pages` | Pantallas de Clientes, Productos y Facturas |
| `src/components` | Notificaciones, campos de formulario y ventana modal |
| `src/utils` | Validaciones, cálculo de la factura (IVA 15 %) y formato de moneda y fecha |
