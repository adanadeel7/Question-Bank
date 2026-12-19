"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const auth_controllers_js_1 = require("../controller/auth.controllers.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const authRouter = express_1.default.Router();
function createStrictAuthLimiter(max = 5, skipSuccessfulRequests = false) {
    return (0, express_rate_limit_1.default)({
        windowMs: 15 * 60 * 1000,
        max,
        skipSuccessfulRequests,
        standardHeaders: true,
        legacyHeaders: false,
        message: { message: "Too many attempts, please try again later" },
    });
}
// CSRF defense for cookie-authenticated endpoints (SameSite=None in cross-site prod)
function requireTrustedOrigin(req, res, next) {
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
        }
        catch {
            // fall through to 403
        }
        return res.status(403).json({ message: "Forbidden: untrusted referer" });
    }
    return res.status(403).json({ message: "Forbidden: missing origin header" });
}
authRouter.post("/register", createStrictAuthLimiter(5, false), auth_controllers_js_1.registerHandler);
authRouter.post("/login", createStrictAuthLimiter(5, true), auth_controllers_js_1.loginHandler);
authRouter.post("/verify-email", createStrictAuthLimiter(10, false), auth_controllers_js_1.verifyEmailHandler);
authRouter.post("/resend-verification", createStrictAuthLimiter(3, false), auth_controllers_js_1.resendVerificationHandler);
authRouter.post("/refresh", requireTrustedOrigin, auth_controllers_js_1.refreshHandler);
authRouter.post("/logout", requireTrustedOrigin, auth_controllers_js_1.logoutHandler);
authRouter.post("/forgot-password", createStrictAuthLimiter(3, false), auth_controllers_js_1.forgotPasswordhandler);
authRouter.post("/reset-password", createStrictAuthLimiter(5, false), auth_controllers_js_1.resetPasswordHandler);
authRouter.get("/me", auth_middleware_js_1.protect, auth_controllers_js_1.meHandler);
authRouter.get("/google", createStrictAuthLimiter(20, false), auth_controllers_js_1.googleAuthStartHandler);
authRouter.get("/google/callback", createStrictAuthLimiter(20, false), auth_controllers_js_1.googleAuthCallback);
authRouter.post("/google/exchange", createStrictAuthLimiter(10, false), auth_controllers_js_1.googleExchangeHandler);
exports.default = authRouter;
