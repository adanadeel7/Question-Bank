"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.protect = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_models_js_1 = require("../models/User.models.js");
const protect = async (req, res, next) => {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
        token = req.headers.authorization.split(" ")[1];
    }
    if (!token) {
        return res.status(401).json({ message: "Not authorized, no token provided" });
    }
    try {
        const jwtSecret = process.env.JWT_ACCESS_SECRET;
        if (!jwtSecret) {
            throw new Error("JWT_ACCESS_SECRET is not defined in environment variables");
        }
        const decoded = jsonwebtoken_1.default.verify(token, jwtSecret, { algorithms: ["HS256"] });
        const user = await User_models_js_1.User.findById(decoded.sub).select("-password -twoFactorSecret -resetPassword -resetPasswordExpires -refreshTokenHash");
        if (!user) {
            return res.status(401).json({ message: "Not authorized, user not found" });
        }
        if (user.tokenVersion !== decoded.tokenVersion) {
            return res.status(401).json({ message: "Not authorized, token expired" });
        }
        req.user = user;
        return next();
    }
    catch (error) {
        console.error("Auth middleware error:", error);
        return res.status(401).json({ message: "Not authorized, token failed" });
    }
};
exports.protect = protect;
