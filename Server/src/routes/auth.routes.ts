import express from "express";
import rateLimit from "express-rate-limit";
import {
  registerHandler,
  resetPasswordHandler,
  loginHandler,
  forgotPasswordhandler,
  verifyEmailHandler,
  resendVerificationHandler,
  logoutHandler,
  refreshHandler,
  meHandler,
  googleAuthStartHandler,
  googleAuthCallback,
  googleExchangeHandler,
} from "../controller/auth.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";

const authRouter = express.Router();

function createStrictAuthLimiter(max = 5) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts, please try again later" },
  });
}

authRouter.post("/register", createStrictAuthLimiter(), registerHandler);
authRouter.post("/login", createStrictAuthLimiter(), loginHandler);
authRouter.get("/verify-email", verifyEmailHandler);
authRouter.post("/resend-verification", createStrictAuthLimiter(3), resendVerificationHandler);
authRouter.post("/refresh", refreshHandler);
authRouter.post("/logout", logoutHandler);
authRouter.post("/forgot-password", createStrictAuthLimiter(), forgotPasswordhandler);
authRouter.post("/reset-password", createStrictAuthLimiter(), resetPasswordHandler);
authRouter.get("/me", protect, meHandler);
authRouter.get("/google", googleAuthStartHandler);
authRouter.get("/google/callback", googleAuthCallback);
authRouter.post("/google/exchange", googleExchangeHandler);

export default authRouter;
