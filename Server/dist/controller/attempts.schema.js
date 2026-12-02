"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.attemptSchema = void 0;
const zod_1 = require("zod");
const attemptSchema = zod_1.z.object({
    question: zod_1.z.string().regex(/^[0-9a-fA-F]{24}$/),
    marksScored: zod_1.z.number().min(0),
    timeTaken: zod_1.z.number().min(0),
});
exports.attemptSchema = attemptSchema;
