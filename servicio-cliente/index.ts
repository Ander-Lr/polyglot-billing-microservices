import fastify from "fastify";
import { fileURLToPath } from "node:url";
import { sequelize } from "./src/config/database";
import { clienteRouter } from "./src/routes/cliente.router";

const PORT = Number(process.env.PORT) || 3001;

const app = fastify({
    logger: true
});

if (process.env.ENVIRONMENT !== "production") {
    const openApiPath = fileURLToPath(new URL("./openapi.json", import.meta.url));
    await app.register(import("@fastify/swagger"), {
        mode: "static",
        specification: {
            path: openApiPath,
            baseDir: fileURLToPath(new URL(".", import.meta.url))
        }
    });
    await app.register(import("@fastify/swagger-ui"), {
        routePrefix: "/docs/cliente",
        uiConfig: {
            url: "/openapi/cliente.json",
            deepLinking: true
        }
    });
    app.get("/openapi/cliente.json", { schema: { hide: true } }, async () => app.swagger());
}

app.register(clienteRouter, { prefix: "/api" });
const iniciar = async () => {
    try {
        await sequelize.authenticate();
        await sequelize.sync();

        await app.listen({
            port: PORT,
            host: "0.0.0.0"
        });
        console.log("Microservicios cliente ejecutando en el puerto " + PORT);
    } catch (error) {
        app.log.error(error);
        process.exit(1);
    }
}
iniciar();
