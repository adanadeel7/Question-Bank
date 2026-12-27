import { Request, Response } from "express";
import { Question, TOPICS } from "../models/Questions.models.js";
import { SYLLABUS_SUBJECTS } from "../config/syllabus.js";
import { Attempt } from "../models/Attempt.models.js";
import { User } from "../models/User.models.js";
import { z } from "zod";
import { createQuestionSchema, updateQuestionSchema } from "./createQuestion.schema.js";
import { uploadBufferToCloudinary, deleteFromCloudinary } from "../config/cloudinaryUpload.js";
import { getQuestionsSchema } from "./getQuestions.schema.js";
import { isAllowedImageBuffer } from "../middlewares/upload.middleware.js";
import {
  getCachedCatalog,
  invalidateCatalogCache,
  setCachedCatalog,
} from "../services/catalogCache.js";
import mongoose, { QueryFilter } from "mongoose";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getAllowedSubjectCodes(req: Request): Promise<number[] | null> {
  if (req.user?.role === "admin") return null;
  const userDoc = await User.findById(req.user!.id).select("subjects").lean();
  const raw = userDoc?.subjects?.length ? userDoc.subjects : ["9709"];
  return raw.map((c) => Number(c)).filter((n) => !Number.isNaN(n));
}

async function createQuestionHandler(req: Request, res: Response) {
  let uploadedPublicIds: string[] = [];
  try {
    const result = createQuestionSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        message: "Invalid data",
        errors: result.error.flatten(),
      });
    }

    const files = req.files as
      | { content?: Express.Multer.File[]; marking_scheme?: Express.Multer.File[] }
      | undefined;

    const contentFile = files?.content?.[0];
    const markingSchemeFile = files?.marking_scheme?.[0];
    const isMcq = result.data.questionType === "mcq";

    if (!contentFile || (!isMcq && !markingSchemeFile)) {
      return res.status(400).json({
        message: isMcq
          ? "Content image is required for MCQ questions"
          : "Both content and marking_scheme images are required",
      });
    }

    if (
      !isAllowedImageBuffer(contentFile.buffer) ||
      (markingSchemeFile && !isAllowedImageBuffer(markingSchemeFile.buffer))
    ) {
      return res.status(400).json({
        message: "Uploaded files must be valid PNG, JPEG, or WebP images",
      });
    }

    const content = await uploadBufferToCloudinary(contentFile.buffer);
    uploadedPublicIds.push(content.publicId);

    let marking_scheme: { url: string; publicId: string } | undefined;
    if (markingSchemeFile) {
      marking_scheme = await uploadBufferToCloudinary(markingSchemeFile.buffer);
      uploadedPublicIds.push(marking_scheme.publicId);
    }

    const question = await Question.create({
      ...result.data,
      content,
      ...(marking_scheme ? { marking_scheme } : {}),
      state: "tagged",
    });

    invalidateCatalogCache();

    return res.status(201).json({
      message: "Question created",
      question,
    });
  } catch (error) {
    if (uploadedPublicIds.length > 0) {
      await Promise.allSettled(uploadedPublicIds.map((pid) => deleteFromCloudinary(pid)));
    }
    const mongoErr = error as { code?: number };
    if (mongoErr?.code === 11000) {
      return res.status(409).json({
        message: "Question already exists for this subject, paper, year, session, variant, and number",
      });
    }
    console.error("Create question error:", error);
    return res.status(500).json({
      message: "Internal Error",
    });
  }
}

async function getQuestionHandler(req: Request, res: Response) {
  const result = getQuestionsSchema.safeParse(req.query);

  if (!result.success) {
    return res.status(400).json({
      message: "Invalid data",
      errors: result.error.flatten(),
    });
  }

  const { code, paper, topics, sessions, variants, from, to, unseen, bookmarked, difficulty, q, page, limit } =
    result.data;
  const pageNum = page ?? 1;
  const limitNum = limit ?? 100;
  // Students only ever see reviewed questions
  const filter: QueryFilter<typeof Question> = { state: "reviewed" };

  if (code !== undefined) {
    filter.code = code;
  }

  if (paper !== undefined) {
    if (paper === 1) {
      filter.$or = [{ paper: 1 }, { paper: { $exists: false } }];
    } else {
      filter.paper = paper;
    }
  }

  if (topics.length > 0) {
    filter.topic = { $in: topics };
  }

  if (sessions.length > 0) {
    filter.session = { $in: sessions };
  }

  if (variants.length > 0) {
    filter.variant = { $in: variants };
  }

  if (from !== undefined || to !== undefined) {
    filter.year = {};
    if (from !== undefined) filter.year.$gte = from;
    if (to !== undefined) filter.year.$lte = to;
  }

  if (q && q.length > 0) {
    filter.text = { $regex: escapeRegex(q), $options: "i" };
  }

  if (difficulty === "easy") {
    filter.attemptCount = { $gte: 1 };
    filter.avgScorePct = { $gte: 75 };
  } else if (difficulty === "medium") {
    filter.attemptCount = { $gte: 1 };
    filter.avgScorePct = { $gte: 45, $lt: 75 };
  } else if (difficulty === "hard") {
    filter.attemptCount = { $gte: 1 };
    filter.avgScorePct = { $lt: 45 };
  } else if (difficulty === "hardest") {
    filter.attemptCount = { $gte: 1 };
    filter.avgScorePct = { $ne: null };
  }

  try {
    const allowedCodes = await getAllowedSubjectCodes(req);
    if (allowedCodes !== null) {
      if (code !== undefined) {
        if (!allowedCodes.includes(code)) {
          return res.status(403).json({
            message: "You do not have access to this subject. Request access from Settings.",
          });
        }
      } else {
        filter.code = { $in: allowedCodes };
      }
    }

    const idConditions: Record<string, unknown> = {};

    if (bookmarked) {
      const userDoc = await User.findById(req.user!.id).select("bookmarks").lean();
      const bmIds = userDoc?.bookmarks ?? [];
      if (bmIds.length === 0) {
        return res.status(200).json({
          message: "Questions found",
          questions: [],
          page: pageNum,
          limit: limitNum,
        });
      }
      idConditions.$in = bmIds;
    }

    if (unseen) {
      const attemptedIds = await Attempt.distinct("question", {
        user: req.user!.id,
      });
      idConditions.$nin = attemptedIds;
    }

    if (Object.keys(idConditions).length > 0) {
      filter._id = idConditions;
    }

    const sortSpec: Record<string, 1 | -1> =
      difficulty === "hardest"
        ? { avgScorePct: 1, attemptCount: -1, year: -1 }
        : { year: -1, variant: 1, question_number: 1 };

    const questions = await Question.find(filter)
      .select("-marking_scheme -correctOption -content.publicId")
      .sort(sortSpec)
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean();

    const finalQuestions =
      difficulty === "hardest" && questions.length > 5
        ? questions.slice(0, Math.max(5, Math.ceil(questions.length * 0.2)))
        : questions;

    return res.status(200).json({
      message: "Questions found",
      questions: finalQuestions,
      page: pageNum,
      limit: limitNum,
    });
  } catch (error) {
    console.error("Get questions error:", error);
    return res.status(500).json({
      message: "Internal Error",
    });
  }
}

const mistakeQuerySchema = z.object({
  code: z.coerce.number().int().min(1000).max(9999).optional(),
  paper: z.coerce.number().int().min(1).max(9).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

async function getMistakeQuestionsHandler(req: Request, res: Response) {
  try {
    const parsed = mistakeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ message: "Invalid query parameters", errors: parsed.error.flatten() });
    }
    const { code, paper, limit } = parsed.data;
    const allowedCodes = await getAllowedSubjectCodes(req);
    if (allowedCodes !== null && code !== undefined && !allowedCodes.includes(code)) {
      return res.status(403).json({
        message: "You do not have access to this subject. Request access from Settings.",
      });
    }

    const userObjectId = new mongoose.Types.ObjectId(req.user!.id);

    const latestAttempts = await Attempt.aggregate<{
      _id: mongoose.Types.ObjectId;
      latestScored: number;
      latestAt: Date;
      question: {
        _id: mongoose.Types.ObjectId;
        subject: string;
        code: number;
        paper?: number;
        year: number;
        session: string;
        variant: number;
        question_number: number;
        questionType?: "structured" | "mcq";
        content: { url: string };
        text: string;
        topic: string;
        state: string;
        marks: number;
        attemptCount?: number;
        avgScorePct?: number | null;
      };
    }>([
      { $match: { user: userObjectId } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$question",
          latestScored: { $first: "$marksScored" },
          latestAt: { $first: "$createdAt" },
        },
      },
      {
        $lookup: {
          from: "questions",
          localField: "_id",
          foreignField: "_id",
          as: "question",
        },
      },
      { $unwind: "$question" },
      { $match: { "question.state": "reviewed" } },
      ...(code !== undefined
        ? [{ $match: { "question.code": code } }]
        : allowedCodes !== null
          ? [{ $match: { "question.code": { $in: allowedCodes } } }]
          : []),
      ...(paper && !Number.isNaN(paper)
        ? [
            {
              $match:
                paper === 1
                  ? { $or: [{ "question.paper": 1 }, { "question.paper": { $exists: false } }] }
                  : { "question.paper": paper },
            },
          ]
        : []),
      {
        $addFields: {
          latestPct: {
            $cond: [
              { $gt: ["$question.marks", 0] },
              { $divide: ["$latestScored", "$question.marks"] },
              1,
            ],
          },
        },
      },
      { $match: { latestPct: { $lt: 0.7 } } },
      { $sort: { latestPct: 1, latestAt: -1 } },
      { $limit: limit },
    ]);

    const questions = latestAttempts.map((row) => ({
      _id: row.question._id,
      subject: row.question.subject,
      code: row.question.code,
      paper: row.question.paper ?? 1,
      year: row.question.year,
      session: row.question.session,
      variant: row.question.variant,
      question_number: row.question.question_number,
      questionType: row.question.questionType ?? "structured",
      content: { url: row.question.content.url },
      text: row.question.text,
      topic: row.question.topic,
      state: row.question.state,
      marks: row.question.marks,
      attemptCount: row.question.attemptCount ?? 0,
      avgScorePct: row.question.avgScorePct ?? null,
    }));

    return res.status(200).json({
      message: "Mistake questions found",
      count: questions.length,
      questions,
    });
  } catch (error) {
    console.error("Get mistake questions error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

async function getAdminQuestionsHandler(req: Request, res: Response) {
  const result = getQuestionsSchema.safeParse(req.query);

  if (!result.success) {
    return res.status(400).json({
      message: "Invalid data",
      errors: result.error.flatten(),
    });
  }

  const { code, paper, topics, sessions, variants, from, to, state, page, limit } = result.data;
  const pageNum = page ?? 1;
  const limitNum = limit ?? 100;
  const filter: QueryFilter<typeof Question> = {};

  if (state === "unreviewed") {
    filter.state = { $ne: "reviewed" };
  } else if (state) {
    filter.state = state;
  }
  if (code !== undefined) {
    filter.code = code;
  }
  if (paper !== undefined) {
    if (paper === 1) {
      filter.$or = [{ paper: 1 }, { paper: { $exists: false } }];
    } else {
      filter.paper = paper;
    }
  }
  if (topics.length > 0) {
    filter.topic = { $in: topics };
  }
  if (sessions.length > 0) {
    filter.session = { $in: sessions };
  }
  if (variants.length > 0) {
    filter.variant = { $in: variants };
  }
  if (from !== undefined || to !== undefined) {
    filter.year = {};
    if (from !== undefined) filter.year.$gte = from;
    if (to !== undefined) filter.year.$lte = to;
  }

  try {
    const [questions, total, reviewedCount] = await Promise.all([
      Question.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Question.countDocuments(filter),
      Question.countDocuments({ ...filter, state: "reviewed" }),
    ]);

    return res.status(200).json({
      message: "Questions found",
      questions,
      total,
      reviewedCount,
      unreviewedCount: total - reviewedCount,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    });
  } catch (error) {
    console.error("Admin get questions error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

async function getAdminQuestionByIdHandler(req: Request, res: Response) {
  const id = req.params.id as string;

  if (!OBJECT_ID_REGEX.test(id)) {
    return res.status(400).json({ message: "Invalid question id" });
  }

  try {
    const question = await Question.findById(id);
    if (!question) {
      return res.status(404).json({ message: "Question not found" });
    }
    return res.status(200).json({ message: "Question found", question });
  } catch (error) {
    console.error("Admin get question by id error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

async function getPublicCatalogHandler(_req: Request, res: Response) {
  try {
    const cached = getCachedCatalog<Record<string, unknown>>();
    if (cached) {
      return res.status(200).json(cached);
    }

    const [topicAgg, sampleQuestion] = await Promise.all([
      Question.aggregate<{
        _id: { code: number; paper: number; topic: string };
        count: number;
        minYear: number;
        maxYear: number;
      }>([
        { $match: { state: "reviewed" } },
        {
          $group: {
            _id: {
              code: "$code",
              paper: { $ifNull: ["$paper", 1] },
              topic: "$topic",
            },
            count: { $sum: 1 },
            minYear: { $min: "$year" },
            maxYear: { $max: "$year" },
          },
        },
      ]),
      Question.findOne({ state: "reviewed" })
        .sort({ year: -1, createdAt: -1 })
        .select("subject code paper year session variant question_number questionType topic marks text content.url marking_scheme.url")
        .lean(),
    ]);

    const key = (code: number, paper: number, topic: string) => `${code}:${paper}:${topic}`;
    const byKey = new Map(topicAgg.map((r) => [key(r._id.code, r._id.paper, r._id.topic), r]));
    const byTopic = new Map<string, { count: number; minYear: number | null; maxYear: number | null }>();

    for (const row of topicAgg) {
      const existing = byTopic.get(row._id.topic);
      if (!existing) {
        byTopic.set(row._id.topic, {
          count: row.count,
          minYear: row.minYear,
          maxYear: row.maxYear,
        });
      } else {
        existing.count += row.count;
        existing.minYear = existing.minYear === null ? row.minYear : Math.min(existing.minYear, row.minYear);
        existing.maxYear = existing.maxYear === null ? row.maxYear : Math.max(existing.maxYear, row.maxYear);
      }
    }

    const subjects = SYLLABUS_SUBJECTS.map((subj) => {
      const papers = subj.papers.map((p) => {
        const paperTopics = p.topics.map((t) => {
          const hit = byKey.get(key(subj.code, p.paper, t.value));
          return {
            slug: t.value,
            label: t.label,
            count: hit?.count ?? 0,
            minYear: hit?.minYear ?? null,
            maxYear: hit?.maxYear ?? null,
          };
        });
        const paperCount = paperTopics.reduce((sum, t) => sum + t.count, 0);
        const mins = paperTopics.map((t) => t.minYear).filter((y): y is number => y !== null);
        const maxs = paperTopics.map((t) => t.maxYear).filter((y): y is number => y !== null);
        return {
          paper: p.paper,
          name: p.name,
          shortName: p.shortName,
          count: paperCount,
          minYear: mins.length ? Math.min(...mins) : null,
          maxYear: maxs.length ? Math.max(...maxs) : null,
          topics: paperTopics,
        };
      });

      const subjCount = papers.reduce((sum, p) => sum + p.count, 0);
      const mins = papers.map((p) => p.minYear).filter((y): y is number => y !== null);
      const maxs = papers.map((p) => p.maxYear).filter((y): y is number => y !== null);
      return {
        code: subj.code,
        name: subj.name,
        count: subjCount,
        minYear: mins.length ? Math.min(...mins) : null,
        maxYear: maxs.length ? Math.max(...maxs) : null,
        papers,
      };
    });

    const topics = TOPICS.map((slug) => {
      const row = byTopic.get(slug);
      return {
        slug,
        count: row?.count ?? 0,
        minYear: row?.minYear ?? null,
        maxYear: row?.maxYear ?? null,
      };
    });

    const totalQuestions = subjects.reduce((sum, s) => sum + s.count, 0);

    const payload = {
      totalQuestions,
      subjects,
      topics,
      sampleQuestion: sampleQuestion ?? null,
    };
    setCachedCatalog(payload);

    return res.status(200).json(payload);
  } catch (error) {
    console.error("Public catalog error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

async function getMarkingSchemeHandler(req: Request, res: Response) {
  const id = req.params.id as string;

  if (!OBJECT_ID_REGEX.test(id)) {
    return res.status(400).json({
      message: "Invalid question id",
    });
  }

  try {
    const query =
      req.user?.role === "admin" ? { _id: id } : { _id: id, state: "reviewed" as const };
    const question = await Question.findOne(query).select(
      "code marking_scheme marks questionType correctOption",
    );

    if (!question) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    const allowedCodes = await getAllowedSubjectCodes(req);
    if (allowedCodes !== null && !allowedCodes.includes(question.code)) {
      return res.status(403).json({
        message: "You do not have access to this subject. Request access from Settings.",
      });
    }

    const ms = question.marking_scheme?.url
      ? req.user?.role === "admin"
        ? question.marking_scheme
        : { url: question.marking_scheme.url }
      : null;

    return res.status(200).json({
      message: "Marking scheme found",
      questionType: question.questionType ?? "structured",
      correctOption: question.correctOption,
      marking_scheme: ms,
      marks: question.marks,
    });
  } catch (error) {
    console.error("Get marking scheme error:", error);
    return res.status(500).json({
      message: "Internal Error",
    });
  }
}

async function reviewQuestionHandler(req: Request, res: Response) {
  const id = req.params.id as string;

  if (!OBJECT_ID_REGEX.test(id)) {
    return res.status(400).json({
      message: "Invalid question id",
    });
  }

  try {
    const question = await Question.findByIdAndUpdate(
      id,
      { state: "reviewed" },
      { returnDocument: "after" },
    );

    if (!question) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    invalidateCatalogCache();

    return res.status(200).json({
      message: "Question marked reviewed",
      question,
    });
  } catch (error) {
    console.error("Review question error:", error);
    return res.status(500).json({
      message: "Internal Error",
    });
  }
}

const reviewAllSchema = z.object({
  code: z.coerce.number().int().min(1000).max(9999).optional(),
  paper: z.coerce.number().int().min(1).max(9).optional(),
});

async function reviewAllQuestionsHandler(req: Request, res: Response) {
  const parsed = reviewAllSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid filter",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const { code, paper } = parsed.data;
    const filter: QueryFilter<typeof Question> = { state: { $ne: "reviewed" } };
    if (code !== undefined) filter.code = code;
    if (paper !== undefined) {
      if (paper === 1) {
        filter.$or = [{ paper: 1 }, { paper: { $exists: false } }];
      } else {
        filter.paper = paper;
      }
    }

    const result = await Question.updateMany(filter, { $set: { state: "reviewed" } });

    if (result.modifiedCount > 0) {
      invalidateCatalogCache();
    }

    console.info(
      "[ADMIN_AUDIT]",
      JSON.stringify({
        action: "review_all_questions",
        actorId: req.user?.id,
        code: code ?? "all",
        paper: paper ?? "all",
        approvedCount: result.modifiedCount,
        at: new Date().toISOString(),
      }),
    );

    return res.status(200).json({
      message: `Approved ${result.modifiedCount} question${result.modifiedCount === 1 ? "" : "s"}`,
      approvedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Review all questions error:", error);
    return res.status(500).json({
      message: "Internal Error",
    });
  }
}

async function updateQuestionHandler(req: Request, res: Response) {
  const id = req.params.id as string;

  if (!OBJECT_ID_REGEX.test(id)) {
    return res.status(400).json({
      message: "Invalid question id",
    });
  }

  const newlyUploadedPublicIds: string[] = [];
  try {
    const result = updateQuestionSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        message: "Invalid data",
        errors: result.error.flatten(),
      });
    }

    const existing = await Question.findById(id);

    if (!existing) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    const files = req.files as
      | { content?: Express.Multer.File[]; marking_scheme?: Express.Multer.File[] }
      | undefined;

    const contentFile = files?.content?.[0];
    const markingSchemeFile = files?.marking_scheme?.[0];

    if (
      (contentFile && !isAllowedImageBuffer(contentFile.buffer)) ||
      (markingSchemeFile && !isAllowedImageBuffer(markingSchemeFile.buffer))
    ) {
      return res.status(400).json({
        message: "Uploaded files must be valid PNG, JPEG, or WebP images",
      });
    }

    const updateData: Record<string, unknown> = { ...result.data };
    const effectiveType = result.data.questionType ?? existing.questionType ?? "structured";
    const effectiveCorrectOption = result.data.correctOption ?? existing.correctOption;
    if (effectiveType === "mcq" && !effectiveCorrectOption) {
      return res.status(400).json({
        message: "correctOption (A, B, C, or D) is required for MCQ questions",
      });
    }

    const oldPublicIdsToDelete: string[] = [];

    if (contentFile) {
      const newContent = await uploadBufferToCloudinary(contentFile.buffer);
      newlyUploadedPublicIds.push(newContent.publicId);
      oldPublicIdsToDelete.push(existing.content.publicId);
      updateData.content = newContent;
    }

    if (markingSchemeFile) {
      const newMarkingScheme = await uploadBufferToCloudinary(markingSchemeFile.buffer);
      newlyUploadedPublicIds.push(newMarkingScheme.publicId);
      if (existing.marking_scheme?.publicId) {
        oldPublicIdsToDelete.push(existing.marking_scheme.publicId);
      }
      updateData.marking_scheme = newMarkingScheme;
    }

    const question = await Question.findByIdAndUpdate(
      id,
      { $set: updateData },
      { returnDocument: "after" },
    );

    // Only delete old assets AFTER the database update succeeds
    if (oldPublicIdsToDelete.length > 0) {
      await Promise.allSettled(oldPublicIdsToDelete.map((pid) => deleteFromCloudinary(pid)));
    }

    invalidateCatalogCache();

    return res.status(200).json({
      message: "Question updated",
      question,
    });
  } catch (error) {
    if (newlyUploadedPublicIds.length > 0) {
      await Promise.allSettled(newlyUploadedPublicIds.map((pid) => deleteFromCloudinary(pid)));
    }
    console.error("Update question error:", error);
    return res.status(500).json({
      message: "Internal Error",
    });
  }
}

async function deleteQuestionHandler(req: Request, res: Response) {
  const id = req.params.id as string;

  if (!OBJECT_ID_REGEX.test(id)) {
    return res.status(400).json({
      message: "Invalid question id",
    });
  }

  try {
    const existing = await Question.findById(id);

    if (!existing) {
      return res.status(404).json({
        message: "Question not found",
      });
    }

    await Question.findByIdAndDelete(id);

    const toDelete = [existing.content.publicId];
    if (existing.marking_scheme?.publicId) {
      toDelete.push(existing.marking_scheme.publicId);
    }
    await Promise.allSettled(toDelete.map((pid) => deleteFromCloudinary(pid)));

    invalidateCatalogCache();

    return res.status(200).json({
      message: "Question deleted",
    });
  } catch (error) {
    console.error("Delete question error:", error);
    return res.status(500).json({
      message: "Internal Error",
    });
  }
}

export {
  createQuestionHandler,
  getQuestionHandler,
  getMistakeQuestionsHandler,
  getAdminQuestionsHandler,
  getAdminQuestionByIdHandler,
  getPublicCatalogHandler,
  getMarkingSchemeHandler,
  reviewQuestionHandler,
  reviewAllQuestionsHandler,
  updateQuestionHandler,
  deleteQuestionHandler,
};
