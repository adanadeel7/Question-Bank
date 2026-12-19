"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.historyHandler = historyHandler;
const Attempt_models_js_1 = require("../models/Attempt.models.js");
const MAX_HISTORY_LIMIT = 100;
const DEFAULT_HISTORY_LIMIT = 50;
async function historyHandler(req, res) {
    try {
        const rawLimit = Number(req.query.limit);
        const rawPage = Number(req.query.page);
        const limit = Number.isInteger(rawLimit) && rawLimit >= 1
            ? Math.min(rawLimit, MAX_HISTORY_LIMIT)
            : DEFAULT_HISTORY_LIMIT;
        const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
        const skip = (page - 1) * limit;
        // Serve directly from Attempt (single source of truth; no duplicate History writes)
        const entries = await Attempt_models_js_1.Attempt.find({ user: req.user.id })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate("question", "session year variant question_number topic marks")
            .lean();
        return res.status(200).json({
            message: "History found",
            history: entries,
            page,
            limit,
        });
    }
    catch (error) {
        console.error("History fetch error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
