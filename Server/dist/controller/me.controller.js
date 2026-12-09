"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMyStatsHandler = getMyStatsHandler;
exports.updateMyProfileHandler = updateMyProfileHandler;
exports.deleteMyAccountHandler = deleteMyAccountHandler;
const zod_1 = require("zod");
const userStats_models_js_1 = require("../models/userStats.models.js");
const User_models_js_1 = require("../models/User.models.js");
const Attempt_models_js_1 = require("../models/Attempt.models.js");
const History_models_js_1 = require("../models/History.models.js");
const auth_controllers_js_1 = require("./auth.controllers.js");
const updateProfileSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(3).max(100).optional(),
    examSession: zod_1.z.string().trim().min(1).max(60).optional(),
    subjects: zod_1.z.array(zod_1.z.string().trim().min(1).max(20)).min(1).max(10).optional(),
    onboardingCompleted: zod_1.z.boolean().optional(),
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
    try {
        const userId = req.user.id;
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
