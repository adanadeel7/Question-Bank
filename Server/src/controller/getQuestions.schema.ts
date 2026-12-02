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

const optionalYear = z.preprocess(
  (v) => (v === "" || v === undefined ? undefined : v),
  z.coerce.number().int().min(1990).max(2100).optional(),
);

const getQuestionsSchema = z.object({
  topics: topicList,
  sessions: multiSelect,
  variants: variantList,
  from: optionalYear,
  to: optionalYear,
  unseen: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  state: z.enum(["cropped", "tagged", "reviewed"]).optional(),
});

export { getQuestionsSchema };
export type GetQuestionsQuery = z.infer<typeof getQuestionsSchema>;
