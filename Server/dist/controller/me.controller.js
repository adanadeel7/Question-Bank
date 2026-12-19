"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMyStatsHandler = getMyStatsHandler;
exports.updateMyProfileHandler = updateMyProfileHandler;
exports.deleteMyAccountHandler = deleteMyAccountHandler;
exports.getMyBookmarksHandler = getMyBookmarksHandler;
exports.toggleBookmarkHandler = toggleBookmarkHandler;
const zod_1 = require("zod");
const userStats_models_js_1 = require("../models/userStats.models.js");
const User_models_js_1 = require("../models/User.models.js");
const Attempt_models_js_1 = require("../models/Attempt.models.js");
const History_models_js_1 = require("../models/History.models.js");
const hash_js_1 = require("../libs/hash.js");
const auth_controllers_js_1 = require("./auth.controllers.js");
const syllabus_js_1 = require("../config/syllabus.js");
const VALID_SUBJECT_CODES = syllabus_js_1.SYLLABUS_SUBJECTS.map((s) => String(s.code));
const updateProfileSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(3).max(100).optional(),
    examSession: zod_1.z.string().trim().min(1).max(60).optional(),
    subjects: zod_1.z.array(zod_1.z.enum(VALID_SUBJECT_CODES)).min(1).max(10).optional(),
    onboardingCompleted: zod_1.z.boolean().optional(),
});
const deleteAccountSchema = zod_1.z.object({
    password: zod_1.z.string().min(1).max(72).optional(),
    confirmEmail: zod_1.z.string().email().max(254).optional(),
});
async function getMyStatsHandler(req, res) {
    try {
        const findUser = await userStats_models_js_1.UserStats.findOne({ user: req.user.id });
        if (!findUser) {
            return res.status(200).json({
                message: "No attempts yet",
                stats: {
                    topics: {},
                    totalAttempted: 0,
                    totalMarksScored: 0,
                    totalMarksPossible: 0,
                    totalTimeTaken: 0,
                },
            });
        }
        return res.status(200).json({
            message: "Stats found",
            stats: findUser,
        });
    }
    catch (error) {
        console.error("Get stats error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
async function updateMyProfileHandler(req, res) {
    const result = updateProfileSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            message: "Invalid data",
            errors: result.error.flatten(),
        });
    }
    try {
        const updated = await User_models_js_1.User.findByIdAndUpdate(req.user.id, { $set: result.data }, { returnDocument: "after" }).select("-password -twoFactorSecret -resetPassword -resetPasswordExpires -refreshTokenHash");
        if (!updated) {
            return res.status(404).json({ message: "User not found" });
        }
        return res.status(200).json({
            message: "Profile updated",
            user: (0, auth_controllers_js_1.formatUser)(updated),
        });
    }
    catch (error) {
        console.error("Update profile error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
async function deleteMyAccountHandler(req, res) {
    const parsed = deleteAccountSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid confirmation payload" });
    }
    try {
        const userId = req.user.id;
        const userDoc = await User_models_js_1.User.findById(userId);
        if (!userDoc) {
            return res.status(404).json({ message: "User not found" });
        }
        if (userDoc.role === "admin") {
            return res.status(403).json({
                message: "Admin accounts cannot be self-deleted via this endpoint.",
            });
        }
        if (userDoc.password) {
            if (!parsed.data.password) {
                return res.status(400).json({
                    message: "Please enter your current password to confirm account deletion.",
                });
            }
            const ok = await (0, hash_js_1.checkPassword)(parsed.data.password, userDoc.password);
            if (!ok) {
                return res.status(403).json({ message: "Incorrect password." });
            }
        }
        else {
            const confirmed = parsed.data.confirmEmail?.toLowerCase().trim();
            if (!confirmed || confirmed !== userDoc.email.toLowerCase()) {
                return res.status(400).json({
                    message: "Please type your email address to confirm account deletion.",
                });
            }
        }
        await Promise.all([
            Attempt_models_js_1.Attempt.deleteMany({ user: userId }),
            History_models_js_1.History.deleteMany({ user: userId }),
            userStats_models_js_1.UserStats.deleteOne({ user: userId }),
            User_models_js_1.User.findByIdAndDelete(userId),
        ]);
        res.clearCookie("refreshToken", (0, auth_controllers_js_1.getRefreshCookieOptions)());
        return res.status(200).json({ message: "Account deleted" });
    }
    catch (error) {
        console.error("Delete account error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
async function getMyBookmarksHandler(req, res) {
    try {
        const userDoc = await User_models_js_1.User.findById(req.user.id).select("bookmarks").lean();
        const bookmarks = (userDoc?.bookmarks ?? []).map((id) => String(id));
        return res.status(200).json({ bookmarks });
    }
    catch (error) {
        console.error("Get bookmarks error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
async function toggleBookmarkHandler(req, res) {
    try {
        const questionId = String(req.params.questionId);
        if (!OBJECT_ID_REGEX.test(questionId)) {
            return res.status(400).json({ message: "Invalid question ID" });
        }
        const userDoc = await User_models_js_1.User.findById(req.user.id).select("bookmarks");
        if (!userDoc) {
            return res.status(404).json({ message: "User not found" });
        }
        const existing = (userDoc.bookmarks ?? []).map((id) => String(id));
        const isBookmarked = existing.includes(questionId);
        const updated = await User_models_js_1.User.findByIdAndUpdate(req.user.id, isBookmarked
            ? { $pull: { bookmarks: questionId } }
            : { $addToSet: { bookmarks: questionId } }, { returnDocument: "after" })
            .select("bookmarks")
            .lean();
        const bookmarks = (updated?.bookmarks ?? []).map((id) => String(id));
        return res.status(200).json({
            bookmarked: !isBookmarked,
            bookmarks,
        });
    }
    catch (error) {
        console.error("Toggle bookmark error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
