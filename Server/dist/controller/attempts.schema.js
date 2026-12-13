"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.attemptSchema = void 0;
const zod_1 = require("zod");
const Questions_models_js_1 = require("../models/Questions.models.js");
const attemptSchema = zod_1.z.object({
    question: zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/),
    marksScored: zod_1.z.number().int().min(0).max(100).optional(),
    selectedOption: zod_1.z.enum(Questions_models_js_1.MCQ_OPTIONS).optional(),
    timeTaken: zod_1.z.number().int().min(0).max(86400),
});
exports.attemptSchema = attemptSchema;
