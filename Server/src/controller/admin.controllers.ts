import { Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { User } from "../models/User.models.js";
import { Question } from "../models/Questions.models.js";
import { Attempt } from "../models/Attempt.models.js";
import { History } from "../models/History.models.js";
import { UserStats } from "../models/userStats.models.js";
import { SYLLABUS_SUBJECTS } from "../config/syllabus.js";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const listUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: z.enum(["student", "admin"]).optional(),
  verified: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const updateRoleSchema = z.object({
  role: z.enum(["student", "admin"]),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getAdminOverviewHandler(_req: Request, res: Response) {
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      questionGroups,
      totalUsers,
      verifiedUsers,
      adminCount,
      onboardedCount,
      googleAuthCount,
      newLast7Days,
      newLast30Days,
      subjectInterestAgg,
      totalAttempts,
      attemptsLast7Days,
      activeUsers7dAgg,
      accuracyAgg,
      dailyAttemptsAgg,
      attemptsBySubjectAgg,
      pendingSubjectRequestsAgg,
    ] = await Promise.all([
      Question.aggregate<{
        _id: { code: number; paper: number };
        total: number;
        reviewed: number;
      }>([
        {
          $group: {
            _id: { code: "$code", paper: { $ifNull: ["$paper", 1] } },
            total: { $sum: 1 },
            reviewed: {
              $sum: { $cond: [{ $eq: ["$state", "reviewed"] }, 1, 0] },
            },
          },
        },
      ]),
      User.countDocuments({}),
      User.countDocuments({ isEmailVerified: true }),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ onboardingCompleted: true }),
      User.countDocuments({ googleId: { $exists: true, $ne: null } }),
      User.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      User.aggregate<{ _id: string; count: number }>([
        { $unwind: { path: "$subjects", preserveNullAndEmptyArrays: false } },
        { $group: { _id: "$subjects", count: { $sum: 1 } } },
      ]),
      Attempt.countDocuments({}),
      Attempt.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      Attempt.distinct("user", { createdAt: { $gte: sevenDaysAgo } }),
      Attempt.aggregate<{ totalScored: number; totalPossible: number }>([
        {
          $lookup: {
            from: "questions",
            localField: "question",
            foreignField: "_id",
            as: "q",
          },
        },
        { $unwind: "$q" },
        {
          $group: {
            _id: null,
            totalScored: { $sum: "$marksScored" },
            totalPossible: { $sum: "$q.marks" },
          },
        },
      ]),
      Attempt.aggregate<{
        _id: string;
        count: number;
        users: mongoose.Types.ObjectId[];
        totalScored: number;
        totalPossible: number;
      }>([
        { $match: { createdAt: { $gte: thirtyDaysAgo } } },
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
            users: { $addToSet: "$user" },
            totalScored: { $sum: "$marksScored" },
            totalPossible: { $sum: "$qMarks" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Attempt.aggregate<{
        _id: number;
        count: number;
        totalScored: number;
        totalPossible: number;
      }>([
        {
          $lookup: {
            from: "questions",
            localField: "question",
            foreignField: "_id",
            as: "q",
          },
        },
        { $unwind: "$q" },
        {
          $group: {
            _id: "$q.code",
            count: { $sum: 1 },
            totalScored: { $sum: "$marksScored" },
            totalPossible: { $sum: "$q.marks" },
          },
        },
      ]),
      User.aggregate<{ count: number }>([
        { $unwind: "$subjectRequests" },
        { $match: { "subjectRequests.status": "pending" } },
        { $count: "count" },
      ]),
    ]);

    const paperCountsMap = new Map<string, { total: number; reviewed: number }>();
    for (const row of questionGroups) {
      paperCountsMap.set(`${row._id.code}:${row._id.paper}`, {
        total: row.total,
        reviewed: row.reviewed,
      });
    }

    const interestMap = new Map<string, number>();
    for (const row of subjectInterestAgg) {
      interestMap.set(String(row._id), row.count);
    }

    let grandTotal = 0;
    let grandReviewed = 0;

    const subjects = SYLLABUS_SUBJECTS.map((subj) => {
      let subjTotal = 0;
      let subjReviewed = 0;

      const papers = subj.papers.map((p) => {
        const stats = paperCountsMap.get(`${subj.code}:${p.paper}`) ?? { total: 0, reviewed: 0 };
        subjTotal += stats.total;
        subjReviewed += stats.reviewed;
        return {
          paper: p.paper,
          name: p.name,
          shortName: p.shortName,
          total: stats.total,
          reviewed: stats.reviewed,
          unreviewed: Math.max(0, stats.total - stats.reviewed),
        };
      });

      grandTotal += subjTotal;
      grandReviewed += subjReviewed;

      return {
        code: subj.code,
        name: subj.name,
        total: subjTotal,
        reviewed: subjReviewed,
        unreviewed: Math.max(0, subjTotal - subjReviewed),
        studentCount: interestMap.get(String(subj.code)) ?? 0,
        papers,
      };
    });

    const acc = accuracyAgg[0];
    const avgAccuracyPct =
      acc && acc.totalPossible > 0 ? Math.round((acc.totalScored / acc.totalPossible) * 100) : 0;

    // Build contiguous 30-day series (UTC YYYY-MM-DD)
    const dailyMap = new Map(
      dailyAttemptsAgg.map((d) => [
        d._id,
        {
          count: d.count,
          uniqueUsers: d.users.length,
          avgAccuracyPct:
            d.totalPossible > 0 ? Math.round((d.totalScored / d.totalPossible) * 100) : 0,
        },
      ]),
    );
    const dailyAttempts: {
      date: string;
      count: number;
      uniqueUsers: number;
      avgAccuracyPct: number;
    }[] = [];
    for (let offset = 29; offset >= 0; offset--) {
      const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const entry = dailyMap.get(key);
      dailyAttempts.push({
        date: key,
        count: entry?.count ?? 0,
        uniqueUsers: entry?.uniqueUsers ?? 0,
        avgAccuracyPct: entry?.avgAccuracyPct ?? 0,
      });
    }

    const attemptsBySubjectMap = new Map(attemptsBySubjectAgg.map((a) => [a._id, a]));
    const attemptsBySubject = SYLLABUS_SUBJECTS.map((subj) => {
      const row = attemptsBySubjectMap.get(subj.code);
      return {
        code: subj.code,
        name: subj.name,
        count: row?.count ?? 0,
        avgAccuracyPct:
          row && row.totalPossible > 0 ? Math.round((row.totalScored / row.totalPossible) * 100) : 0,
      };
    });

    return res.status(200).json({
      questions: {
        total: grandTotal,
        reviewed: grandReviewed,
        unreviewed: Math.max(0, grandTotal - grandReviewed),
      },
      subjects,
      users: {
        total: totalUsers,
        verified: verifiedUsers,
        unverified: Math.max(0, totalUsers - verifiedUsers),
        admins: adminCount,
        students: Math.max(0, totalUsers - adminCount),
        onboarded: onboardedCount,
        googleAuth: googleAuthCount,
        newLast7Days,
        newLast30Days,
        activeLast7Days: activeUsers7dAgg.length,
        pendingSubjectRequests: pendingSubjectRequestsAgg[0]?.count ?? 0,
      },
      activity: {
        totalAttempts,
        attemptsLast7Days,
        avgAccuracyPct,
        dailyAttempts,
        attemptsBySubject,
      },
    });
  } catch (error) {
    console.error("Admin overview error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

export async function getAdminUsersHandler(req: Request, res: Response) {
  try {
    const parsed = listUsersQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Invalid query parameters",
        errors: parsed.error.flatten(),
      });
    }

    const { search, role, verified, page, limit } = parsed.data;
    const filter: Record<string, unknown> = {};

    if (role) filter.role = role;
    if (verified === "true") filter.isEmailVerified = true;
    if (verified === "false") filter.isEmailVerified = false;
    if (search) {
      const safe = escapeRegex(search);
      filter.$or = [
        { name: { $regex: safe, $options: "i" } },
        { email: { $regex: safe, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(filter)
        .select(
          "name email role isEmailVerified googleId examSession subjects onboardingCompleted createdAt updatedAt",
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const userIds = users.map((u) => u._id);
    const attemptStats =
      userIds.length > 0
        ? await Attempt.aggregate<{
            _id: mongoose.Types.ObjectId;
            attemptCount: number;
            totalScored: number;
            totalPossible: number;
            lastActiveAt: Date;
          }>([
            { $match: { user: { $in: userIds } } },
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
                _id: "$user",
                attemptCount: { $sum: 1 },
                totalScored: { $sum: "$marksScored" },
                totalPossible: { $sum: "$qMarks" },
                lastActiveAt: { $max: "$createdAt" },
              },
            },
          ])
        : [];

    const statsByUserId = new Map<
      string,
      { attemptCount: number; accuracyPct: number | null; lastActiveAt: Date | null }
    >();
    for (const s of attemptStats) {
      statsByUserId.set(String(s._id), {
        attemptCount: s.attemptCount,
        accuracyPct:
          s.totalPossible > 0 ? Math.round((s.totalScored / s.totalPossible) * 100) : null,
        lastActiveAt: s.lastActiveAt ?? null,
      });
    }

    const enriched = users.map((u) => {
      const s = statsByUserId.get(String(u._id));
      return {
        _id: String(u._id),
        name: u.name,
        email: u.email,
        role: u.role,
        isEmailVerified: u.isEmailVerified,
        authProvider: u.googleId ? "google" : "email",
        examSession: u.examSession ?? "May/June 2026",
        subjects: u.subjects ?? [],
        onboardingCompleted: Boolean(u.onboardingCompleted),
        createdAt: (u as unknown as { createdAt?: Date }).createdAt ?? null,
        attemptCount: s?.attemptCount ?? 0,
        accuracyPct: s?.accuracyPct ?? null,
        lastActiveAt: s?.lastActiveAt ?? null,
      };
    });

    return res.status(200).json({
      users: enriched,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error("Admin list users error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

export async function updateAdminUserRoleHandler(req: Request, res: Response) {
  try {
    const id = String(req.params.id);
    if (!OBJECT_ID_REGEX.test(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const parsed = updateRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Invalid role", errors: parsed.error.flatten() });
    }

    if (req.user?.id === id && parsed.data.role !== "admin") {
      return res.status(400).json({ message: "You cannot remove your own admin role" });
    }

    const updated = await User.findByIdAndUpdate(
      id,
      {
        $set: { role: parsed.data.role },
        $unset: { refreshTokenHash: 1 },
        $inc: { tokenVersion: 1 },
      },
      { returnDocument: "after" },
    ).select("name email role isEmailVerified");

    if (!updated) {
      return res.status(404).json({ message: "User not found" });
    }

    console.info(
      "[ADMIN_AUDIT]",
      JSON.stringify({
        action: "update_user_role",
        actorId: req.user?.id,
        targetUserId: id,
        newRole: parsed.data.role,
        at: new Date().toISOString(),
      }),
    );

    return res.status(200).json({ message: "User role updated", user: updated });
  } catch (error) {
    console.error("Update user role error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

export async function verifyAdminUserHandler(req: Request, res: Response) {
  try {
    const id = String(req.params.id);
    if (!OBJECT_ID_REGEX.test(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const updated = await User.findByIdAndUpdate(
      id,
      { $set: { isEmailVerified: true } },
      { returnDocument: "after" },
    ).select("name email role isEmailVerified");

    if (!updated) {
      return res.status(404).json({ message: "User not found" });
    }

    console.info(
      "[ADMIN_AUDIT]",
      JSON.stringify({
        action: "verify_user_email",
        actorId: req.user?.id,
        targetUserId: id,
        at: new Date().toISOString(),
      }),
    );

    return res.status(200).json({ message: "User email verified", user: updated });
  } catch (error) {
    console.error("Verify user error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

export async function deleteAdminUserHandler(req: Request, res: Response) {
  try {
    const id = String(req.params.id);
    if (!OBJECT_ID_REGEX.test(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    if (req.user?.id === id) {
      return res.status(400).json({ message: "You cannot delete your own admin account here" });
    }

    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: "User not found" });
    }

    await Promise.all([
      Attempt.deleteMany({ user: id }),
      History.deleteMany({ user: id }),
      UserStats.deleteOne({ user: id }),
    ]);

    console.info(
      "[ADMIN_AUDIT]",
      JSON.stringify({
        action: "delete_user",
        actorId: req.user?.id,
        targetUserId: id,
        at: new Date().toISOString(),
      }),
    );

    return res.status(200).json({ message: "User deleted" });
  } catch (error) {
    console.error("Delete user error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

const resolveSubjectRequestSchema = z.object({
  action: z.enum(["approve", "reject"]),
});

export async function getAdminSubjectRequestsHandler(_req: Request, res: Response) {
  try {
    const users = await User.find({ "subjectRequests.status": "pending" })
      .select("name email subjects subjectRequests")
      .lean();

    const requests: {
      userId: string;
      name: string;
      email: string;
      currentSubjects: string[];
      code: string;
      reason: string;
      requestedAt: Date;
    }[] = [];

    for (const u of users) {
      for (const r of u.subjectRequests ?? []) {
        if (r.status === "pending") {
          requests.push({
            userId: String(u._id),
            name: u.name,
            email: u.email,
            currentSubjects: u.subjects ?? [],
            code: r.code,
            reason: r.reason ?? "",
            requestedAt: r.requestedAt,
          });
        }
      }
    }

    requests.sort(
      (a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime(),
    );

    return res.status(200).json({ requests });
  } catch (error) {
    console.error("Get subject requests error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

export async function resolveSubjectRequestHandler(req: Request, res: Response) {
  try {
    const id = String(req.params.id);
    const code = String(req.params.code);
    if (!OBJECT_ID_REGEX.test(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const validCodes = new Set(SYLLABUS_SUBJECTS.map((s) => String(s.code)));
    if (!validCodes.has(code)) {
      return res.status(400).json({ message: "Invalid subject code" });
    }

    const parsed = resolveSubjectRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Invalid action", errors: parsed.error.flatten() });
    }

    const { action } = parsed.data;
    const nextStatus = action === "approve" ? "approved" : "rejected";

    const updateOp: Record<string, unknown> = {
      $set: {
        "subjectRequests.$[elem].status": nextStatus,
        "subjectRequests.$[elem].reviewedAt": new Date(),
      },
    };
    if (action === "approve") {
      updateOp.$addToSet = { subjects: code };
    }

    const updated = await User.findByIdAndUpdate(id, updateOp, {
      arrayFilters: [{ "elem.code": code, "elem.status": "pending" }],
      returnDocument: "after",
    }).select("name email subjects subjectRequests");

    if (!updated) {
      return res.status(404).json({ message: "User not found" });
    }

    console.info(
      "[ADMIN_AUDIT]",
      JSON.stringify({
        action: `${action}_subject_request`,
        actorId: req.user?.id,
        targetUserId: id,
        subjectCode: code,
        at: new Date().toISOString(),
      }),
    );

    return res.status(200).json({
      message: action === "approve" ? `Approved access to ${code}` : `Rejected request for ${code}`,
      user: updated,
    });
  } catch (error) {
    console.error("Resolve subject request error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}
