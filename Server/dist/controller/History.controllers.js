"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.historyHandler = historyHandler;
const History_models_js_1 = require("../models/History.models.js");
async function historyHandler(req, res) {
    try {
        const findUser = await History_models_js_1.History.find({ user: req.user.id })
            .sort({ createdAt: -1 })
            .populate("question", "session year variant question_number topic marks");
        return res.status(200).json({
            message: "History found",
            history: findUser,
        });
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
