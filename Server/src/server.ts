import "dotenv/config";
import http from "http";
import mongoose from "mongoose";
import app from "./app.js";
import ConnectoDB from "./config/db.js";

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
    let parsed: URL;
    try {
      parsed = new URL(process.env.APP_URL);
    } catch {
      throw new Error("APP_URL must be a valid URL");
    }
    if (parsed.protocol !== "https:") {
      throw new Error("APP_URL must use https:// in production");
    }
  }
}

async function startServer() {
  validateEnv();
  await ConnectoDB();

  const port = Number(process.env.PORT) || 8000;
  const server = http.createServer(app);

  server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await mongoose.connection.close();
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
