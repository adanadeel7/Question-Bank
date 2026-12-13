import { z } from "zod";
import { TOPICS } from "../models/Questions.models.js";

const createQuestionSchema = z.object({
  subject: z.string().trim().min(1).max(100),
  code: z.coerce.number().int().min(1000).max(9999),
  paper: z.coerce.number().int().min(1).max(9).default(1),
  year: z.coerce.number().int().min(1990).max(2100),
  session: z.string().trim().min(1).max(50),
  variant: z.coerce.number().int().min(1).max(99),
  question_number: z.coerce.number().int().min(1).max(100),
  topic: z.enum(TOPICS),
  marks: z.coerce.number().int().min(1).max(100),
  text: z.string().trim().min(1).max(10000),
});

const updateQuestionSchema = createQuestionSchema.partial();

export { createQuestionSchema, updateQuestionSchema };
