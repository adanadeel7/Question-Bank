import express, { Request, Response, NextFunction } from "express";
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

function createStrictAuthLimiter(max = 5, skipSuccessfulRequests = false) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    skipSuccessfulRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts, please try again later" },
  });
}

// CSRF defense for cookie-authenticated endpoints (SameSite=None in cross-site prod)
function requireTrustedOrigin(req: Request, res: Response, next: NextFunction) {
  const expectedOrigin = (process.env.APP_URL || "http://localhost:5173").replace(/\/+$/, "");
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const xRequestedWith = req.headers["x-requested-with"];

  if (xRequestedWith !== "fetch") {
    return res.status(403).json({ message: "Forbidden: missing required CSRF header" });
  }

  if (origin) {
    if (origin.replace(/\/+$/, "") !== expectedOrigin) {
      return res.status(403).json({ message: "Forbidden: untrusted origin" });
    }
    return next();
  }

  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (refOrigin === expectedOrigin) {
        return next();
      }
    } catch {
      // fall through to 403
    }
    return res.status(403).json({ message: "Forbidden: untrusted referer" });
  }

  return res.status(403).json({ message: "Forbidden: missing origin header" });
}

authRouter.post("/register", createStrictAuthLimiter(5, false), registerHandler);
authRouter.post("/login", createStrictAuthLimiter(5, true), loginHandler);
authRouter.post("/verify-email", createStrictAuthLimiter(10, false), verifyEmailHandler);
authRouter.post("/resend-verification", createStrictAuthLimiter(3, false), resendVerificationHandler);
authRouter.post("/refresh", requireTrustedOrigin, refreshHandler);
authRouter.post("/logout", requireTrustedOrigin, logoutHandler);
authRouter.post("/forgot-password", createStrictAuthLimiter(3, false), forgotPasswordhandler);
authRouter.post("/reset-password", createStrictAuthLimiter(5, false), resetPasswordHandler);
authRouter.get("/me", protect, meHandler);
authRouter.get("/google", createStrictAuthLimiter(20, false), googleAuthStartHandler);
authRouter.get("/google/callback", createStrictAuthLimiter(20, false), googleAuthCallback);
authRouter.post("/google/exchange", createStrictAuthLimiter(10, false), googleExchangeHandler);

export default authRouter;
