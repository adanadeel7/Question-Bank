import { Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { UserStats } from "../models/userStats.models.js";
import { User } from "../models/User.models.js";
import { Attempt } from "../models/Attempt.models.js";
import { History } from "../models/History.models.js";
import { checkPassword } from "../libs/hash.js";
import { formatUser, getRefreshCookieOptions } from "./auth.controllers.js";
import { SYLLABUS_SUBJECTS } from "../config/syllabus.js";

const VALID_SUBJECT_CODES = SYLLABUS_SUBJECTS.map((s) => String(s.code)) as [string, ...string[]];

const updateProfileSchema = z.object({
  name: z.string().trim().min(3).max(100).optional(),
  examSession: z.string().trim().min(1).max(60).optional(),
  subjects: z.array(z.enum(VALID_SUBJECT_CODES)).min(1).max(10).optional(),
  onboardingCompleted: z.boolean().optional(),
});

const deleteAccountSchema = z.object({
  password: z.string().min(1).max(72).optional(),
  confirmEmail: z.string().email().max(254).optional(),
});

async function getMyStatsHandler(req: Request, res: Response) {
  try {
    const userId = req.user!.id;
    const now = new Date();
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const [findUser, dailyAgg] = await Promise.all([
      UserStats.findOne({ user: userId }).lean(),
      Attempt.aggregate<{
        _id: string;
        count: number;
        totalScored: number;
        totalPossible: number;
      }>([
        {
          $match: {
            user: new mongoose.Types.ObjectId(userId),
            createdAt: { $gte: fourteenDaysAgo },
          },
        },
        {
          $lookup: {
            from: "questions",
            localField: "question",
            foreignField: "_id",
            as: "q",
          },
        },
        {
          $addFields: {
            qMarks: { $ifNull: [{ $arrayElemAt: ["$q.marks", 0] }, 0] },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            count: { $sum: 1 },
            totalScored: { $sum: "$marksScored" },
            totalPossible: { $sum: "$qMarks" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const dailyMap = new Map(
      dailyAgg.map((d) => [
        d._id,
        {
          count: d.count,
          accuracyPct:
            d.totalPossible > 0 ? Math.round((d.totalScored / d.totalPossible) * 100) : 0,
        },
      ]),
    );

    const dailyActivity: { date: string; count: number; accuracyPct: number }[] = [];
    for (let offset = 13; offset >= 0; offset--) {
      const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const entry = dailyMap.get(key);
      dailyActivity.push({
        date: key,
        count: entry?.count ?? 0,
        accuracyPct: entry?.accuracyPct ?? 0,
      });
    }

    if (!findUser) {
      return res.status(200).json({
        message: "No attempts yet",
        stats: {
          topics: {},
          totalAttempted: 0,
          totalMarksScored: 0,
          totalMarksPossible: 0,
          totalTimeTaken: 0,
          dailyActivity,
        },
      });
    }

    return res.status(200).json({
      message: "Stats found",
      stats: {
        ...findUser,
        dailyActivity,
      },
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
    if (result.data.subjects && req.user?.role !== "admin") {
      const existingUser = await User.findById(req.user!.id)
        .select("subjects onboardingCompleted")
        .lean();
      if (existingUser?.onboardingCompleted) {
        const currentSet = new Set(existingUser.subjects ?? []);
        const addingNew = result.data.subjects.some((code) => !currentSet.has(code));
        if (addingNew) {
          return res.status(403).json({
            message:
              "Subjects are locked after onboarding. Submit a subject access request for admin approval.",
          });
        }
      }
    }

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
  const parsed = deleteAccountSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid confirmation payload" });
  }

  try {
    const userId = req.user!.id;
    const userDoc = await User.findById(userId);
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
      const ok = await checkPassword(parsed.data.password, userDoc.password);
      if (!ok) {
        return res.status(403).json({ message: "Incorrect password." });
      }
    } else {
      const confirmed = parsed.data.confirmEmail?.toLowerCase().trim();
      if (!confirmed || confirmed !== userDoc.email.toLowerCase()) {
        return res.status(400).json({
          message: "Please type your email address to confirm account deletion.",
        });
      }
    }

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

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

async function getMyBookmarksHandler(req: Request, res: Response) {
  try {
    const userDoc = await User.findById(req.user!.id).select("bookmarks").lean();
    const bookmarks = (userDoc?.bookmarks ?? []).map((id) => String(id));
    return res.status(200).json({ bookmarks });
  } catch (error) {
    console.error("Get bookmarks error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

async function toggleBookmarkHandler(req: Request, res: Response) {
  try {
    const questionId = String(req.params.questionId);
    if (!OBJECT_ID_REGEX.test(questionId)) {
      return res.status(400).json({ message: "Invalid question ID" });
    }

    const userDoc = await User.findById(req.user!.id).select("bookmarks");
    if (!userDoc) {
      return res.status(404).json({ message: "User not found" });
    }

    const existing = (userDoc.bookmarks ?? []).map((id) => String(id));
    const isBookmarked = existing.includes(questionId);

    const updated = await User.findByIdAndUpdate(
      req.user!.id,
      isBookmarked
        ? { $pull: { bookmarks: questionId } }
        : { $addToSet: { bookmarks: questionId } },
      { returnDocument: "after" },
    )
      .select("bookmarks")
      .lean();

    const bookmarks = (updated?.bookmarks ?? []).map((id) => String(id));
    return res.status(200).json({
      bookmarked: !isBookmarked,
      bookmarks,
    });
  } catch (error) {
    console.error("Toggle bookmark error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

const subjectRequestSchema = z.object({
  code: z.enum(VALID_SUBJECT_CODES),
  reason: z.string().trim().max(300).optional(),
});

async function requestSubjectAccessHandler(req: Request, res: Response) {
  const parsed = subjectRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid subject request",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const { code, reason } = parsed.data;
    const userDoc = await User.findById(req.user!.id);
    if (!userDoc) {
      return res.status(404).json({ message: "User not found" });
    }

    if ((userDoc.subjects ?? []).includes(code)) {
      return res.status(400).json({ message: "You already have access to this subject" });
    }

    const alreadyPending = (userDoc.subjectRequests ?? []).some(
      (r) => r.code === code && r.status === "pending",
    );
    if (alreadyPending) {
      return res.status(400).json({ message: "You already have a pending request for this subject" });
    }

    const updated = await User.findByIdAndUpdate(
      req.user!.id,
      {
        $push: {
          subjectRequests: {
            code,
            reason: reason ?? "",
            status: "pending",
            requestedAt: new Date(),
          },
        },
      },
      { returnDocument: "after" },
    ).select("-password -twoFactorSecret -resetPassword -resetPasswordExpires -refreshTokenHash");

    if (!updated) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(201).json({
      message: "Subject access request submitted for admin approval",
      user: formatUser(updated),
    });
  } catch (error) {
    console.error("Request subject access error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

export {
  getMyStatsHandler,
  updateMyProfileHandler,
  deleteMyAccountHandler,
  getMyBookmarksHandler,
  toggleBookmarkHandler,
  requestSubjectAccessHandler,
};
