import { Request, Response } from "express";
import { Question } from "../models/Questions.models.js";
import { attemptSchema } from "./attempts.schema.js";
import {
  AttemptValidationError,
  gradeAttempt,
  recordAttempt,
} from "../services/attempt.service.js";

async function createAttemptHandler(req: Request, res: Response) {
  try {
    const result = attemptSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        message: "Invalid data",
        errors: result.error.flatten(),
      });
    }

    const { question, marksScored, selectedOption, timeTaken } = result.data;

    const questionDoc = await Question.findOne({ _id: question, state: "reviewed" });

    if (!questionDoc) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    const finalMarksScored = gradeAttempt(questionDoc, { marksScored, selectedOption });

    const attempt = await recordAttempt({
      userId: req.user!.id,
      questionDoc,
      finalMarksScored,
      timeTaken,
    });

    return res.status(201).json({
      message: "Attempt recorded",
      attempt,
    });
  } catch (error) {
    if (error instanceof AttemptValidationError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Create attempt error:", error);
    return res.status(500).json({
      message: "Internal Error",
    });
  }
}

export { createAttemptHandler };
