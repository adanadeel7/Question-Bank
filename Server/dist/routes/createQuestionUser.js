"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const createQuestion_controllers_js_1 = require("../controller/createQuestion.controllers.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const userquestionRouter = express_1.default.Router();
userquestionRouter.get("/catalog", createQuestion_controllers_js_1.getPublicCatalogHandler);
userquestionRouter.get("/mistakes", auth_middleware_js_1.protect, createQuestion_controllers_js_1.getMistakeQuestionsHandler);
userquestionRouter.get("/", auth_middleware_js_1.protect, createQuestion_controllers_js_1.getQuestionHandler);
userquestionRouter.get("/:id/marking-scheme", auth_middleware_js_1.protect, createQuestion_controllers_js_1.getMarkingSchemeHandler);
exports.default = userquestionRouter;
