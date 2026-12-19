"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const me_controller_js_1 = require("../controller/me.controller.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const meRouter = express_1.default.Router();
const deleteAccountLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many account deletion attempts, please try again later" },
});
meRouter.get("/stats", auth_middleware_js_1.protect, me_controller_js_1.getMyStatsHandler);
meRouter.get("/bookmarks", auth_middleware_js_1.protect, me_controller_js_1.getMyBookmarksHandler);
meRouter.post("/bookmarks/:questionId", auth_middleware_js_1.protect, me_controller_js_1.toggleBookmarkHandler);
meRouter.post("/subject-requests", auth_middleware_js_1.protect, me_controller_js_1.requestSubjectAccessHandler);
meRouter.patch("/", auth_middleware_js_1.protect, me_controller_js_1.updateMyProfileHandler);
meRouter.delete("/", auth_middleware_js_1.protect, deleteAccountLimiter, me_controller_js_1.deleteMyAccountHandler);
exports.default = meRouter;
