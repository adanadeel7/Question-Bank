"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const app_js_1 = __importDefault(require("./app.js"));
const db_js_1 = __importDefault(require("./config/db.js"));
const http_1 = __importDefault(require("http"));
async function startServer() {
    await (0, db_js_1.default)();
    const server = http_1.default.createServer(app_js_1.default);
    server.listen(process.env.PORT, () => {
        console.log(`server is running at ${process.env.PORT}`);
    });
}
startServer();
