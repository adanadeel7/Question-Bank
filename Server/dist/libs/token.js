"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAccessToken = createAccessToken;
exports.createRefreshToken = createRefreshToken;
exports.verifyRefreshToken = verifyRefreshToken;
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
function createAccessToken(userId, tokenVersion, role) {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret)
        throw new Error("JWT_ACCESS_SECRET is not defined");
    return jsonwebtoken_1.default.sign({ sub: userId, tokenVersion, role }, secret, {
        expiresIn: "30m",
        algorithm: "HS256",
    });
}
function createRefreshToken(userId, tokenVersion, role) {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret)
        throw new Error("JWT_REFRESH_SECRET is not defined");
    return jsonwebtoken_1.default.sign({ sub: userId, tokenVersion, role, jti: crypto_1.default.randomUUID() }, secret, {
        expiresIn: "7d",
        algorithm: "HS256",
    });
}
function verifyRefreshToken(token) {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret)
        throw new Error("JWT_REFRESH_SECRET is not defined");
    return jsonwebtoken_1.default.verify(token, secret, { algorithms: ["HS256"] });
}
