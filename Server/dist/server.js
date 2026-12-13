"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const http_1 = __importDefault(require("http"));
const mongoose_1 = __importDefault(require("mongoose"));
const app_js_1 = __importDefault(require("./app.js"));
const db_js_1 = __importDefault(require("./config/db.js"));
const REQUIRED_ENV_VARS = [
    "MONGODB_URI",
    "JWT_ACCESS_SECRET",
    "JWT_REFRESH_SECRET",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
];
function validateEnv() {
    const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
    const required = isProd ? [...REQUIRED_ENV_VARS, "APP_URL"] : REQUIRED_ENV_VARS;
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
    }
    if (isProd && process.env.APP_URL) {
        let parsed;
        try {
            parsed = new URL(process.env.APP_URL);
        }
        catch {
            throw new Error("APP_URL must be a valid URL");
        }
        if (parsed.protocol !== "https:") {
            throw new Error("APP_URL must use https:// in production");
        }
    }
}
async function startServer() {
    validateEnv();
    await (0, db_js_1.default)();
    const port = Number(process.env.PORT) || 8000;
    const server = http_1.default.createServer(app_js_1.default);
    server.listen(port, () => {
        console.log(`Server is running on port ${port}`);
    });
    const shutdown = (signal) => {
        console.log(`Received ${signal}, shutting down gracefully...`);
        server.close(async () => {
            await mongoose_1.default.connection.close();
            process.exit(0);
        });
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
}
startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
});
