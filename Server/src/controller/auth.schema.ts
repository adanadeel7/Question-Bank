import { z } from "zod";

const registerSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(6).max(72),
  name: z.string().trim().min(3).max(100),
});

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(6).max(72),
});

const forgotPasswordSchema = z.object({
  email: z.string().email().max(254),
});

const resendVerificationSchema = z.object({
  email: z.string().email().max(254),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1).max(256),
  password: z.string().min(6).max(72),
});

export {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resendVerificationSchema,
  resetPasswordSchema,
};
