"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAttemptHandler = createAttemptHandler;
const Questions_models_js_1 = require("../models/Questions.models.js");
const User_models_js_1 = require("../models/User.models.js");
const attempts_schema_js_1 = require("./attempts.schema.js");
const attempt_service_js_1 = require("../services/attempt.service.js");
async function createAttemptHandler(req, res) {
    try {
        const result = attempts_schema_js_1.attemptSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: result.error.flatten(),
            });
        }
        const { question, marksScored, selectedOption, timeTaken } = result.data;
        const questionDoc = await Questions_models_js_1.Question.findOne({ _id: question, state: "reviewed" });
        if (!questionDoc) {
            return res.status(404).json({
                message: "Question not found",
            });
        }
        if (req.user?.role !== "admin") {
            const userDoc = await User_models_js_1.User.findById(req.user.id).select("subjects").lean();
            const allowed = new Set((userDoc?.subjects?.length ? userDoc.subjects : ["9709"]).map(Number));
            if (!allowed.has(questionDoc.code)) {
                return res.status(403).json({
                    message: "You do not have access to this subject. Request access from Settings.",
                });
            }
        }
        const finalMarksScored = (0, attempt_service_js_1.gradeAttempt)(questionDoc, { marksScored, selectedOption });
        const attempt = await (0, attempt_service_js_1.recordAttempt)({
            userId: req.user.id,
            questionDoc,
            finalMarksScored,
            timeTaken,
        });
        return res.status(201).json({
            message: "Attempt recorded",
            attempt,
        });
    }
    catch (error) {
        if (error instanceof attempt_service_js_1.AttemptValidationError) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        console.error("Create attempt error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
