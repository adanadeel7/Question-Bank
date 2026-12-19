"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getQuestionsSchema = void 0;
const zod_1 = require("zod");
const Questions_models_js_1 = require("../models/Questions.models.js");
const multiSelect = zod_1.z
    .union([zod_1.z.string(), zod_1.z.array(zod_1.z.string())])
    .optional()
    .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]))
    .transform((arr) => arr.filter((item) => item.trim() !== ""));
const variantList = multiSelect.pipe(zod_1.z.array(zod_1.z.string().regex(/^\d+$/, "Variant must be an integer").transform(Number)));
const topicList = multiSelect.pipe(zod_1.z.array(zod_1.z.enum(Questions_models_js_1.TOPICS)));
const optionalInt = (min, max) => zod_1.z.preprocess((v) => (v === "" || v === undefined ? undefined : v), zod_1.z.coerce.number().int().min(min).max(max).optional());
const getQuestionsSchema = zod_1.z.object({
    code: optionalInt(1000, 9999),
    paper: optionalInt(1, 9),
    topics: topicList,
    sessions: multiSelect,
    variants: variantList,
    from: optionalInt(1990, 2100),
    to: optionalInt(1990, 2100),
    unseen: zod_1.z
        .enum(["true", "false"])
        .optional()
        .transform((v) => v === "true"),
    bookmarked: zod_1.z
        .enum(["true", "false"])
        .optional()
        .transform((v) => v === "true"),
    difficulty: zod_1.z.enum(["easy", "medium", "hard", "hardest"]).optional(),
    q: zod_1.z.string().trim().max(120).optional(),
    state: zod_1.z.enum(["cropped", "tagged", "reviewed", "unreviewed"]).optional(),
    page: optionalInt(1, 10000),
    limit: optionalInt(1, 1000),
});
exports.getQuestionsSchema = getQuestionsSchema;
