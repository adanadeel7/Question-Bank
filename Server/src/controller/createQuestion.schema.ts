import { z } from "zod";
import { MCQ_OPTIONS, QUESTION_TYPES, TOPICS } from "../models/Questions.models.js";

const baseQuestionSchema = z.object({
  subject: z.string().trim().min(1).max(100),
  code: z.coerce.number().int().min(1000).max(9999),
  paper: z.coerce.number().int().min(1).max(9).default(1),
  year: z.coerce.number().int().min(1990).max(2100),
  session: z.string().trim().min(1).max(50),
  variant: z.coerce.number().int().min(1).max(99),
  question_number: z.coerce.number().int().min(1).max(100),
  questionType: z.enum(QUESTION_TYPES).default("structured"),
  correctOption: z.preprocess(
    (v) => (v === "" || v === undefined ? undefined : String(v).toUpperCase().trim()),
    z.enum(MCQ_OPTIONS).optional(),
  ),
  topic: z.enum(TOPICS),
  marks: z.coerce.number().int().min(1).max(100),
  text: z.string().trim().min(1).max(10000),
});

const createQuestionSchema = baseQuestionSchema.superRefine((data, ctx) => {
  if (data.questionType === "mcq" && !data.correctOption) {
    ctx.addIssue({
      code: "custom",
      path: ["correctOption"],
      message: "correctOption (A, B, C, or D) is required for MCQ questions",
    });
  }
});

const updateQuestionSchema = baseQuestionSchema.partial();

export { createQuestionSchema, updateQuestionSchema };
