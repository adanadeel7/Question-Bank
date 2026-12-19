import express, { Request, Response, NextFunction } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import rateLimit from "express-rate-limit";
import multer from "multer";
import authRouter from "./routes/auth.routes.js";
import questionRouter from "./routes/createQuestionAdmin.routes.js";
import adminRouter from "./routes/admin.routes.js";
import userquestionRouter from "./routes/createQuestionUser.js";
import attemptRouter from "./routes/attempts.routes.js";
import meRouter from "./routes/me.routes.js";
import historyRouter from "./routes/history.routes.js";
import { SYLLABUS_SUBJECTS } from "./config/syllabus.js";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use((_req: Request, res: Response, next: NextFunction) => {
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

app.use(
  cors({
    origin: allowedOrigin || false,
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  }),
);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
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
    subjectsCount: SYLLABUS_SUBJECTS.length,
  });
});

app.use("/auth", authLimiter, authRouter);
app.use("/admin/questions", questionRouter);
app.use("/admin", adminRouter);
app.use("/questions", userquestionRouter);
app.use("/attempts", attemptRouter);
app.use("/me", meRouter);
app.use("/history", historyRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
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

export default app;
