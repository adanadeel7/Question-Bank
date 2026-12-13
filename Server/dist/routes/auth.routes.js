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
function createStrictAuthLimiter(max = 5) {
    return (0, express_rate_limit_1.default)({
        windowMs: 15 * 60 * 1000,
        max,
        skipSuccessfulRequests: true,
        standardHeaders: true,
        legacyHeaders: false,
        message: { message: "Too many attempts, please try again later" },
    });
}
authRouter.post("/register", createStrictAuthLimiter(), auth_controllers_js_1.registerHandler);
authRouter.post("/login", createStrictAuthLimiter(), auth_controllers_js_1.loginHandler);
authRouter.get("/verify-email", auth_controllers_js_1.verifyEmailHandler);
authRouter.post("/resend-verification", createStrictAuthLimiter(3), auth_controllers_js_1.resendVerificationHandler);
authRouter.post("/refresh", auth_controllers_js_1.refreshHandler);
authRouter.post("/logout", auth_controllers_js_1.logoutHandler);
authRouter.post("/forgot-password", createStrictAuthLimiter(), auth_controllers_js_1.forgotPasswordhandler);
authRouter.post("/reset-password", createStrictAuthLimiter(), auth_controllers_js_1.resetPasswordHandler);
authRouter.get("/me", auth_middleware_js_1.protect, auth_controllers_js_1.meHandler);
authRouter.get("/google", auth_controllers_js_1.googleAuthStartHandler);
authRouter.get("/google/callback", auth_controllers_js_1.googleAuthCallback);
authRouter.post("/google/exchange", auth_controllers_js_1.googleExchangeHandler);
exports.default = authRouter;
