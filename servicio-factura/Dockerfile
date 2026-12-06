FROM node:26-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build


FROM node:26-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/dist ./dist
# Usuario sin privilegios que ya trae la imagen oficial de Node
USER node
EXPOSE 3003
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3003/api').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# Se ejecuta node directamente: con npm, al detener el contenedor se registra "npm error ... SIGTERM"
CMD ["node", "dist/main"]
