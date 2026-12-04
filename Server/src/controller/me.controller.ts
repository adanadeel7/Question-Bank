import { Request, Response } from "express";
import { z } from "zod";
import { UserStats } from "../models/userStats.models.js";
import { User } from "../models/User.models.js";
import { Attempt } from "../models/Attempt.models.js";
import { History } from "../models/History.models.js";
import { formatUser, getRefreshCookieOptions } from "./auth.controllers.js";

const updateProfileSchema = z.object({
  name: z.string().trim().min(3).max(100).optional(),
  examSession: z.string().trim().min(1).max(60).optional(),
  subjects: z.array(z.string().trim().min(1).max(20)).min(1).max(10).optional(),
  onboardingCompleted: z.boolean().optional(),
});

async function getMyStatsHandler(req: Request, res: Response) {
  try {
    const findUser = await UserStats.findOne({ user: req.user!.id });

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
  } catch (error) {
    console.error("Get stats error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

async function updateMyProfileHandler(req: Request, res: Response) {
  const result = updateProfileSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: "Invalid data",
      errors: result.error.flatten(),
    });
  }

  try {
    const updated = await User.findByIdAndUpdate(
      req.user!.id,
      { $set: result.data },
      { returnDocument: "after" },
    ).select("-password -twoFactorSecret -resetPassword -resetPasswordExpires -refreshTokenHash");

    if (!updated) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({
      message: "Profile updated",
      user: formatUser(updated),
    });
  } catch (error) {
    console.error("Update profile error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

async function deleteMyAccountHandler(req: Request, res: Response) {
  try {
    const userId = req.user!.id;

    await Promise.all([
      Attempt.deleteMany({ user: userId }),
      History.deleteMany({ user: userId }),
      UserStats.deleteOne({ user: userId }),
      User.findByIdAndDelete(userId),
    ]);

    res.clearCookie("refreshToken", getRefreshCookieOptions());

    return res.status(200).json({ message: "Account deleted" });
  } catch (error) {
    console.error("Delete account error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

export { getMyStatsHandler, updateMyProfileHandler, deleteMyAccountHandler };
