import { Request, Response } from "express";
import { Attempt } from "../models/Attempt.models.js";
import { Question } from "../models/Questions.models.js";
import { UserStats } from "../models/userStats.models.js";
import { attemptSchema } from "./attempts.schema.js";
import { History } from "../models/History.models.js";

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

    let finalMarksScored: number;
    if (questionDoc.questionType === "mcq" && questionDoc.correctOption) {
      if (!selectedOption) {
        return res.status(400).json({
          message: "selectedOption is required for MCQ questions",
        });
      }
      finalMarksScored = selectedOption === questionDoc.correctOption ? questionDoc.marks : 0;
    } else {
      if (marksScored === undefined) {
        return res.status(400).json({
          message: "marksScored is required for structured questions",
        });
      }
      if (marksScored > questionDoc.marks) {
        return res.status(400).json({
          message: `marksScored cannot exceed the question's marks (${questionDoc.marks})`,
        });
      }
      finalMarksScored = marksScored;
    }

    const attempt = await Attempt.create({
      user: req.user!.id,
      question,
      marksScored: finalMarksScored,
      timeTaken,
    });

    await UserStats.findOneAndUpdate(
      { user: req.user!.id },
      {
        $inc: {
          totalAttempted: 1,
          totalMarksScored: finalMarksScored,
          totalMarksPossible: questionDoc.marks,
          [`topics.${questionDoc.topic}.attempted`]: 1,
          [`topics.${questionDoc.topic}.marksScored`]: finalMarksScored,
          [`topics.${questionDoc.topic}.marksPossible`]: questionDoc.marks,
        },
      },
      { upsert: true },
    );

    try {
      await History.create({
        user: req.user!.id,
        question,
        marksScored: finalMarksScored,
        timeTaken,
      });
    } catch (historyError) {
      console.error("History write failed (non-fatal):", historyError);
    }

    return res.status(201).json({
      message: "Attempt recorded",
      attempt,
    });
  } catch (error) {
    console.error("Create attempt error:", error);
    return res.status(500).json({
      message: "Internal Error",
    });
  }
}

export { createAttemptHandler };
