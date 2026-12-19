"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Attempt = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const AttemptSchema = new mongoose_1.default.Schema({
    user: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    question: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "Question",
        required: true
    },
    marksScored: {
        type: Number,
        required: true
    },
    timeTaken: {
        type: Number,
        required: true
    }
}, { timestamps: true });
AttemptSchema.index({ user: 1, question: 1 });
AttemptSchema.index({ user: 1, createdAt: -1 });
AttemptSchema.index({ createdAt: -1 });
exports.Attempt = mongoose_1.default.model("Attempt", AttemptSchema);
