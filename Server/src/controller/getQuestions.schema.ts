import { z } from "zod";
import { TOPICS } from "../models/Questions.models.js";

const multiSelect = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]))
  .transform((arr) => arr.filter((item) => item.trim() !== ""));

const variantList = multiSelect.pipe(
  z.array(z.string().regex(/^\d+$/, "Variant must be an integer").transform(Number)),
);

const topicList = multiSelect.pipe(z.array(z.enum(TOPICS)));

const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === undefined ? undefined : v),
    z.coerce.number().int().min(min).max(max).optional(),
  );

const getQuestionsSchema = z.object({
  code: optionalInt(1000, 9999),
  paper: optionalInt(1, 9),
  topics: topicList,
  sessions: multiSelect,
  variants: variantList,
  from: optionalInt(1990, 2100),
  to: optionalInt(1990, 2100),
  unseen: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  bookmarked: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  difficulty: z.enum(["easy", "medium", "hard", "hardest"]).optional(),
  q: z.string().trim().max(120).optional(),
  state: z.enum(["cropped", "tagged", "reviewed", "unreviewed"]).optional(),
  page: optionalInt(1, 10000),
  limit: optionalInt(1, 1000),
});

export { getQuestionsSchema };
export type GetQuestionsQuery = z.infer<typeof getQuestionsSchema>;
