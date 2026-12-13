"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateQuestionSchema = exports.createQuestionSchema = void 0;
const zod_1 = require("zod");
const Questions_models_js_1 = require("../models/Questions.models.js");
const createQuestionSchema = zod_1.z.object({
    subject: zod_1.z.string().trim().min(1).max(100),
    code: zod_1.z.coerce.number().int().min(1000).max(9999),
    paper: zod_1.z.coerce.number().int().min(1).max(9).default(1),
    year: zod_1.z.coerce.number().int().min(1990).max(2100),
    session: zod_1.z.string().trim().min(1).max(50),
    variant: zod_1.z.coerce.number().int().min(1).max(99),
    question_number: zod_1.z.coerce.number().int().min(1).max(100),
    topic: zod_1.z.enum(Questions_models_js_1.TOPICS),
    marks: zod_1.z.coerce.number().int().min(1).max(100),
    text: zod_1.z.string().trim().min(1).max(10000),
});
exports.createQuestionSchema = createQuestionSchema;
const updateQuestionSchema = createQuestionSchema.partial();
exports.updateQuestionSchema = updateQuestionSchema;
