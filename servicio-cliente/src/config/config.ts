import dotenv from "dotenv";

// Carga el .env de servicio-cliente sin importar desde qué carpeta se ejecute
dotenv.config({ path: new URL("../../.env", import.meta.url).pathname });

export const databaseConfig = {
    name: process.env.DB_NAME,
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 5432)
};
