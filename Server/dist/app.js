"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const cors_1 = __importDefault(require("cors"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const multer_1 = __importDefault(require("multer"));
const auth_routes_js_1 = __importDefault(require("./routes/auth.routes.js"));
const createQuestionAdmin_routes_js_1 = __importDefault(require("./routes/createQuestionAdmin.routes.js"));
const admin_routes_js_1 = __importDefault(require("./routes/admin.routes.js"));
const createQuestionUser_js_1 = __importDefault(require("./routes/createQuestionUser.js"));
const attempts_routes_js_1 = __importDefault(require("./routes/attempts.routes.js"));
const me_routes_js_1 = __importDefault(require("./routes/me.routes.js"));
const history_routes_js_1 = __importDefault(require("./routes/history.routes.js"));
const syllabus_js_1 = require("./config/syllabus.js");
const app = (0, express_1.default)();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-XSS-Protection", "0");
    if (process.env.NODE_ENV === "production" || Boolean(process.env.RENDER)) {
        res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    next();
});
const allowedOrigin = process.env.APP_URL?.replace(/\/+$/, "");
app.use((0, cors_1.default)({
    origin: allowedOrigin || false,
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
}));
app.use(express_1.default.json({ limit: "100kb" }));
app.use((0, cookie_parser_1.default)());
const authLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
});
const apiLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    standardHeaders: true,
    legacyHeaders: false,
});
app.use(apiLimiter);
app.get("/health", (_req, res) => {
    res.json({
        status: "ok",
        commit: process.env.RENDER_GIT_COMMIT ?? null,
        subjectsCount: syllabus_js_1.SYLLABUS_SUBJECTS.length,
    });
});
app.use("/auth", authLimiter, auth_routes_js_1.default);
app.use("/admin/questions", createQuestionAdmin_routes_js_1.default);
app.use("/admin", admin_routes_js_1.default);
app.use("/questions", createQuestionUser_js_1.default);
app.use("/attempts", attempts_routes_js_1.default);
app.use("/me", me_routes_js_1.default);
app.use("/history", history_routes_js_1.default);
app.use((err, _req, res, _next) => {
    if (err instanceof multer_1.default.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({ message: "Image exceeds the 5 MB file size limit" });
        }
        return res.status(400).json({ message: `Upload error: ${err.message}` });
    }
    if (err instanceof SyntaxError && "body" in err) {
        return res.status(400).json({ message: "Malformed JSON payload" });
    }
    if (err instanceof Error && err.message.includes("Only PNG, JPEG, and WebP")) {
        return res.status(400).json({ message: err.message });
    }
    console.error("Unhandled Express error:", err);
    return res.status(500).json({ message: "Internal Error" });
});
exports.default = app;
