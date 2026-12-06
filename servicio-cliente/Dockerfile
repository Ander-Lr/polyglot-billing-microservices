FROM oven/bun:1
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
# El código pertenece a root y es de solo lectura para el usuario que ejecuta el servicio
COPY . .
# Usuario sin privilegios que ya trae la imagen oficial de Bun
USER bun
# Sin caché del transpilador: el sistema de archivos del contenedor es de solo lectura
ENV BUN_RUNTIME_TRANSPILER_CACHE_PATH=0
EXPOSE 3001
# Cualquier respuesta HTTP indica que el servicio está escuchando
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD ["bun", "-e", "fetch('http://127.0.0.1:3001/').then(() => process.exit(0), () => process.exit(1))"]
CMD ["bun", "run", "index.ts"]
