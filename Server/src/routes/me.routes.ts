import express from "express";
import {
  getMyStatsHandler,
  updateMyProfileHandler,
  deleteMyAccountHandler,
} from "../controller/me.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const meRouter = express.Router();

meRouter.get("/stats", protect, getMyStatsHandler);
meRouter.patch("/", protect, updateMyProfileHandler);
meRouter.delete("/", protect, deleteMyAccountHandler);

export default meRouter;
