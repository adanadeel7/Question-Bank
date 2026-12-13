"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetPasswordSchema = exports.verifyEmailSchema = exports.resendVerificationSchema = exports.forgotPasswordSchema = exports.registerSchema = exports.loginSchema = void 0;
const zod_1 = require("zod");
const registerSchema = zod_1.z.object({
    email: zod_1.z.string().email().max(254),
    password: zod_1.z.string().min(8).max(72),
    name: zod_1.z.string().trim().min(3).max(100),
});
exports.registerSchema = registerSchema;
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email().max(254),
    password: zod_1.z.string().min(1).max(72),
});
exports.loginSchema = loginSchema;
const forgotPasswordSchema = zod_1.z.object({
    email: zod_1.z.string().email().max(254),
});
exports.forgotPasswordSchema = forgotPasswordSchema;
const resendVerificationSchema = zod_1.z.object({
    email: zod_1.z.string().email().max(254),
});
exports.resendVerificationSchema = resendVerificationSchema;
const verifyEmailSchema = zod_1.z.object({
    token: zod_1.z.string().min(1).max(1024),
});
exports.verifyEmailSchema = verifyEmailSchema;
const resetPasswordSchema = zod_1.z.object({
    token: zod_1.z.string().min(1).max(256),
    password: zod_1.z.string().min(8).max(72),
});
exports.resetPasswordSchema = resetPasswordSchema;
