"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const createQuestion_controllers_js_1 = require("../controller/createQuestion.controllers.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const admin_middleware_js_1 = require("../middlewares/admin.middleware.js");
const upload_middleware_js_1 = require("../middlewares/upload.middleware.js");
const questionRouter = express_1.default.Router();
const questionImages = upload_middleware_js_1.upload.fields([
    { name: "content", maxCount: 1 },
    { name: "marking_scheme", maxCount: 1 },
]);
questionRouter.get("/", auth_middleware_js_1.protect, admin_middleware_js_1.requireAdmin, createQuestion_controllers_js_1.getAdminQuestionsHandler);
questionRouter.patch("/review-all", auth_middleware_js_1.protect, admin_middleware_js_1.requireAdmin, createQuestion_controllers_js_1.reviewAllQuestionsHandler);
questionRouter.get("/:id", auth_middleware_js_1.protect, admin_middleware_js_1.requireAdmin, createQuestion_controllers_js_1.getAdminQuestionByIdHandler);
questionRouter.post("/", auth_middleware_js_1.protect, admin_middleware_js_1.requireAdmin, questionImages, createQuestion_controllers_js_1.createQuestionHandler);
questionRouter.put("/:id", auth_middleware_js_1.protect, admin_middleware_js_1.requireAdmin, questionImages, createQuestion_controllers_js_1.updateQuestionHandler);
questionRouter.patch("/:id/review", auth_middleware_js_1.protect, admin_middleware_js_1.requireAdmin, createQuestion_controllers_js_1.reviewQuestionHandler);
questionRouter.delete("/:id", auth_middleware_js_1.protect, admin_middleware_js_1.requireAdmin, createQuestion_controllers_js_1.deleteQuestionHandler);
exports.default = questionRouter;
