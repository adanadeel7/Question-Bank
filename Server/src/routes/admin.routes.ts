import express from "express";
import rateLimit from "express-rate-limit";
import {
  getAdminOverviewHandler,
  getAdminUsersHandler,
  updateAdminUserRoleHandler,
  verifyAdminUserHandler,
  deleteAdminUserHandler,
  getAdminSubjectRequestsHandler,
  resolveSubjectRequestHandler,
} from "../controller/admin.controllers.js";
import { protect } from "../middlewares/auth.middleware.js";
import { requireAdmin } from "../middlewares/admin.middleware.js";

const adminRouter = express.Router();

const adminMutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many admin actions, please slow down" },
});

adminRouter.get("/overview", protect, requireAdmin, getAdminOverviewHandler);
adminRouter.get("/users", protect, requireAdmin, getAdminUsersHandler);
adminRouter.get("/subject-requests", protect, requireAdmin, getAdminSubjectRequestsHandler);
adminRouter.patch("/users/:id/role", protect, requireAdmin, adminMutationLimiter, updateAdminUserRoleHandler);
adminRouter.patch("/users/:id/verify", protect, requireAdmin, adminMutationLimiter, verifyAdminUserHandler);
adminRouter.patch(
  "/users/:id/subject-requests/:code",
  protect,
  requireAdmin,
  adminMutationLimiter,
  resolveSubjectRequestHandler,
);
adminRouter.delete("/users/:id", protect, requireAdmin, adminMutationLimiter, deleteAdminUserHandler);

export default adminRouter;
