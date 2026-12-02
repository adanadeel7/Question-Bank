"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const History_controllers_js_1 = require("../controller/History.controllers.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const historyRouter = express_1.default.Router();
historyRouter.get("/", auth_middleware_js_1.protect, History_controllers_js_1.historyHandler);
exports.default = historyRouter;
