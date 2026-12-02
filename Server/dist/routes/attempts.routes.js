"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const attempts_controllers_js_1 = require("../controller/attempts.controllers.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const attemptRouter = express_1.default.Router();
attemptRouter.post("/", auth_middleware_js_1.protect, attempts_controllers_js_1.createAttemptHandler);
exports.default = attemptRouter;
