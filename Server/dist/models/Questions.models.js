"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Question = exports.MCQ_OPTIONS = exports.QUESTION_TYPES = exports.TOPICS = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const syllabus_js_1 = require("../config/syllabus.js");
exports.TOPICS = syllabus_js_1.ALL_TOPICS;
const STATES = ["cropped", "tagged", "reviewed"];
exports.QUESTION_TYPES = ["structured", "mcq"];
exports.MCQ_OPTIONS = ["A", "B", "C", "D"];
const questionModel = new mongoose_1.default.Schema({
    subject: {
        type: String,
        required: true,
    },
    code: {
        type: Number,
        required: true,
    },
    paper: {
        type: Number,
        default: 1,
    },
    year: {
        type: Number,
        required: true,
    },
    session: {
        type: String,
        required: true,
    },
    variant: {
        type: Number,
        required: true,
    },
    question_number: {
        type: Number,
        required: true,
    },
    questionType: {
        type: String,
        enum: exports.QUESTION_TYPES,
        default: "structured",
    },
    correctOption: {
        type: String,
        enum: exports.MCQ_OPTIONS,
        default: undefined,
    },
    content: {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
    },
    text: {
        type: String,
        required: true,
    },
    marking_scheme: {
        url: { type: String },
        publicId: { type: String },
    },
    topic: {
        type: String,
        enum: exports.TOPICS,
        required: true,
    },
    state: {
        type: String,
        enum: STATES,
        required: true,
    },
    marks: {
        type: Number,
        required: true,
    },
    attemptCount: {
        type: Number,
        default: 0,
    },
    avgScorePct: {
        type: Number,
        default: null,
    },
}, {
    timestamps: true,
});
questionModel.index({ state: 1, code: 1, paper: 1, topic: 1, year: -1 });
questionModel.index({ state: 1, topic: 1, year: -1 });
questionModel.index({ state: 1, createdAt: -1 });
questionModel.index({ state: 1, avgScorePct: 1 });
questionModel.index({ text: "text" });
questionModel.index({ code: 1, paper: 1, year: 1, session: 1, variant: 1, question_number: 1 }, { unique: true });
exports.Question = mongoose_1.default.model("Question", questionModel);
