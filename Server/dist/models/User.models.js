"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.User = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Userschema = new mongoose_1.default.Schema({
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    password: {
        type: String,
    },
    isEmailVerified: {
        type: Boolean,
        default: false
    },
    twoFactorEnabled: {
        type: Boolean,
        default: false
    },
    twoFactorSecret: {
        type: String,
        default: undefined
    },
    tokenVersion: {
        type: Number,
        default: 0
    },
    resetPassword: {
        type: String,
        default: undefined
    },
    resetPasswordExpires: {
        type: Date,
        default: undefined
    },
    role: {
        type: String,
        enum: ["student", "admin"],
        default: "student"
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true
    },
    refreshTokenHash: {
        type: String,
        default: undefined
    },
    examSession: {
        type: String,
        default: "May/June 2026"
    },
    subjects: {
        type: [String],
        default: ["9709"]
    },
    onboardingCompleted: {
        type: Boolean,
        default: false
    },
    bookmarks: {
        type: [{ type: mongoose_1.default.Schema.Types.ObjectId, ref: "Question" }],
        default: []
    },
    subjectRequests: {
        type: [
            {
                code: { type: String, required: true },
                reason: { type: String, default: "" },
                status: {
                    type: String,
                    enum: ["pending", "approved", "rejected"],
                    default: "pending",
                },
                requestedAt: { type: Date, default: Date.now },
                reviewedAt: { type: Date, default: undefined },
            },
        ],
        default: []
    },
}, { timestamps: true });
exports.User = mongoose_1.default.model("User", Userschema);
