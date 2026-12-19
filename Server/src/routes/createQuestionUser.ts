import express from "express";
import {
  getQuestionHandler,
  getMistakeQuestionsHandler,
  getMarkingSchemeHandler,
  getPublicCatalogHandler,
} from "../controller/createQuestion.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";

const userquestionRouter = express.Router();

userquestionRouter.get("/catalog", getPublicCatalogHandler);
userquestionRouter.get("/mistakes", protect, getMistakeQuestionsHandler);
userquestionRouter.get("/", protect, getQuestionHandler);
userquestionRouter.get("/:id/marking-scheme", protect, getMarkingSchemeHandler);

export default userquestionRouter;
