import { z } from "zod";
import { MCQ_OPTIONS } from "../models/Questions.models.js";

const attemptSchema = z.object({
  question: z.string().regex(/^[0-9a-fA-F]{24}$/),
  marksScored: z.number().int().min(0).max(100).optional(),
  selectedOption: z.enum(MCQ_OPTIONS).optional(),
  timeTaken: z.number().int().min(0).max(86400),
});

export { attemptSchema };
