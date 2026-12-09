"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const node_dns_1 = __importDefault(require("node:dns"));
// On local dev networks where router/ISP DNS fails SRV lookups (mongodb+srv://),
// fall back to public resolvers. In production containers, use the platform's resolver.
if (process.env.NODE_ENV !== "production") {
    node_dns_1.default.setServers(["8.8.8.8", "1.1.1.1"]);
}
async function ConnectoDB() {
    try {
        const mongouri = process.env.MONGODB_URI;
        if (!mongouri) {
            throw new Error("MONGODB_URI is not defined in environment variables");
        }
        await mongoose_1.default.connect(mongouri);
        console.log("MongoDB connection successful");
    }
    catch (error) {
        console.error("MongoDB connection error:", error);
        process.exit(1);
    }
}
exports.default = ConnectoDB;
