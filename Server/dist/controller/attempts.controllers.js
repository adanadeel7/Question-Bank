"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAttemptHandler = createAttemptHandler;
const Attempt_models_js_1 = require("../models/Attempt.models.js");
const Questions_models_js_1 = require("../models/Questions.models.js");
const userStats_models_js_1 = require("../models/userStats.models.js");
const attempts_schema_js_1 = require("./attempts.schema.js");
const History_models_js_1 = require("../models/History.models.js");
async function createAttemptHandler(req, res) {
    try {
        const result = attempts_schema_js_1.attemptSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: result.error.flatten(),
            });
        }
        const { question, marksScored, timeTaken } = result.data;
        const questionDoc = await Questions_models_js_1.Question.findOne({ _id: question, state: "reviewed" });
        if (!questionDoc) {
            return res.status(404).json({
                message: "Question not found",
            });
        }
        if (marksScored > questionDoc.marks) {
            return res.status(400).json({
                message: `marksScored cannot exceed the question's marks (${questionDoc.marks})`,
            });
        }
        const attempt = await Attempt_models_js_1.Attempt.create({
            user: req.user.id,
            question,
            marksScored,
            timeTaken,
        });
        await userStats_models_js_1.UserStats.findOneAndUpdate({ user: req.user.id }, {
            $inc: {
                totalAttempted: 1,
                totalMarksScored: marksScored,
                totalMarksPossible: questionDoc.marks,
                [`topics.${questionDoc.topic}.attempted`]: 1,
                [`topics.${questionDoc.topic}.marksScored`]: marksScored,
                [`topics.${questionDoc.topic}.marksPossible`]: questionDoc.marks,
            },
        }, { upsert: true });
        try {
            await History_models_js_1.History.create({
                user: req.user.id,
                question,
                marksScored,
                timeTaken,
            });
        }
        catch (historyError) {
            console.log("History write failed (non-fatal):", historyError);
        }
        return res.status(201).json({
            message: "Attempt recorded",
            attempt,
        });
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
