"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserStats = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const userStatsSchema = new mongoose_1.default.Schema({
    user: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },
    topics: {
        type: Map,
        of: {
            attempted: { type: Number, default: 0 },
            marksScored: { type: Number, default: 0 },
            marksPossible: { type: Number, default: 0 },
            timeTaken: { type: Number, default: 0 }
        },
        default: {}
    },
    totalAttempted: {
        type: Number,
        default: 0
    },
    totalMarksScored: {
        type: Number,
        default: 0
    },
    totalMarksPossible: {
        type: Number,
        default: 0
    },
    totalTimeTaken: {
        type: Number,
        default: 0
    },
}, { timestamps: true });
exports.UserStats = mongoose_1.default.model("UserStats", userStatsSchema);
