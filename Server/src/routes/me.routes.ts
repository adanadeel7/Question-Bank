import express from "express";
import rateLimit from "express-rate-limit";
import {
  getMyStatsHandler,
  updateMyProfileHandler,
  deleteMyAccountHandler,
  getMyBookmarksHandler,
  toggleBookmarkHandler,
  requestSubjectAccessHandler,
} from "../controller/me.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const meRouter = express.Router();

const deleteAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many account deletion attempts, please try again later" },
});

meRouter.get("/stats", protect, getMyStatsHandler);
meRouter.get("/bookmarks", protect, getMyBookmarksHandler);
meRouter.post("/bookmarks/:questionId", protect, toggleBookmarkHandler);
meRouter.post("/subject-requests", protect, requestSubjectAccessHandler);
meRouter.patch("/", protect, updateMyProfileHandler);
meRouter.delete("/", protect, deleteAccountLimiter, deleteMyAccountHandler);

export default meRouter;
