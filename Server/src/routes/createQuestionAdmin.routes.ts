import express from "express";
import {
  createQuestionHandler,
  getAdminQuestionsHandler,
  getAdminQuestionByIdHandler,
  reviewQuestionHandler,
  reviewAllQuestionsHandler,
  updateQuestionHandler,
  deleteQuestionHandler,
} from "../controller/createQuestion.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";
import { requireAdmin } from "../middlewares/admin.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";

const questionRouter = express.Router();

const questionImages = upload.fields([
  { name: "content", maxCount: 1 },
  { name: "marking_scheme", maxCount: 1 },
]);

questionRouter.get("/", protect, requireAdmin, getAdminQuestionsHandler);
questionRouter.patch("/review-all", protect, requireAdmin, reviewAllQuestionsHandler);
questionRouter.get("/:id", protect, requireAdmin, getAdminQuestionByIdHandler);
questionRouter.post("/", protect, requireAdmin, questionImages, createQuestionHandler);
questionRouter.put("/:id", protect, requireAdmin, questionImages, updateQuestionHandler);
questionRouter.patch("/:id/review", protect, requireAdmin, reviewQuestionHandler);
questionRouter.delete("/:id", protect, requireAdmin, deleteQuestionHandler);

export default questionRouter;
