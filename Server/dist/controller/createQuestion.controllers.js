"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createQuestionHandler = createQuestionHandler;
exports.getQuestionHandler = getQuestionHandler;
exports.getMistakeQuestionsHandler = getMistakeQuestionsHandler;
exports.getAdminQuestionsHandler = getAdminQuestionsHandler;
exports.getAdminQuestionByIdHandler = getAdminQuestionByIdHandler;
exports.getPublicCatalogHandler = getPublicCatalogHandler;
exports.getMarkingSchemeHandler = getMarkingSchemeHandler;
exports.reviewQuestionHandler = reviewQuestionHandler;
exports.reviewAllQuestionsHandler = reviewAllQuestionsHandler;
exports.updateQuestionHandler = updateQuestionHandler;
exports.deleteQuestionHandler = deleteQuestionHandler;
const Questions_models_js_1 = require("../models/Questions.models.js");
const syllabus_js_1 = require("../config/syllabus.js");
const Attempt_models_js_1 = require("../models/Attempt.models.js");
const User_models_js_1 = require("../models/User.models.js");
const zod_1 = require("zod");
const createQuestion_schema_js_1 = require("./createQuestion.schema.js");
const cloudinaryUpload_js_1 = require("../config/cloudinaryUpload.js");
const getQuestions_schema_js_1 = require("./getQuestions.schema.js");
const upload_middleware_js_1 = require("../middlewares/upload.middleware.js");
const catalogCache_js_1 = require("../services/catalogCache.js");
const mongoose_1 = __importDefault(require("mongoose"));
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
async function getAllowedSubjectCodes(req) {
    if (req.user?.role === "admin")
        return null;
    const userDoc = await User_models_js_1.User.findById(req.user.id).select("subjects").lean();
    const raw = userDoc?.subjects?.length ? userDoc.subjects : ["9709"];
    return raw.map((c) => Number(c)).filter((n) => !Number.isNaN(n));
}
async function createQuestionHandler(req, res) {
    let uploadedPublicIds = [];
    try {
        const result = createQuestion_schema_js_1.createQuestionSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: result.error.flatten(),
            });
        }
        const files = req.files;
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
        if (!(0, upload_middleware_js_1.isAllowedImageBuffer)(contentFile.buffer) ||
            (markingSchemeFile && !(0, upload_middleware_js_1.isAllowedImageBuffer)(markingSchemeFile.buffer))) {
            return res.status(400).json({
                message: "Uploaded files must be valid PNG, JPEG, or WebP images",
            });
        }
        const content = await (0, cloudinaryUpload_js_1.uploadBufferToCloudinary)(contentFile.buffer);
        uploadedPublicIds.push(content.publicId);
        let marking_scheme;
        if (markingSchemeFile) {
            marking_scheme = await (0, cloudinaryUpload_js_1.uploadBufferToCloudinary)(markingSchemeFile.buffer);
            uploadedPublicIds.push(marking_scheme.publicId);
        }
        const question = await Questions_models_js_1.Question.create({
            ...result.data,
            content,
            ...(marking_scheme ? { marking_scheme } : {}),
            state: "tagged",
        });
        (0, catalogCache_js_1.invalidateCatalogCache)();
        return res.status(201).json({
            message: "Question created",
            question,
        });
    }
    catch (error) {
        if (uploadedPublicIds.length > 0) {
            await Promise.allSettled(uploadedPublicIds.map((pid) => (0, cloudinaryUpload_js_1.deleteFromCloudinary)(pid)));
        }
        const mongoErr = error;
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
async function getQuestionHandler(req, res) {
    const result = getQuestions_schema_js_1.getQuestionsSchema.safeParse(req.query);
    if (!result.success) {
        return res.status(400).json({
            message: "Invalid data",
            errors: result.error.flatten(),
        });
    }
    const { code, paper, topics, sessions, variants, from, to, unseen, bookmarked, difficulty, q, page, limit } = result.data;
    const pageNum = page ?? 1;
    const limitNum = limit ?? 100;
    // Students only ever see reviewed questions
    const filter = { state: "reviewed" };
    if (code !== undefined) {
        filter.code = code;
    }
    if (paper !== undefined) {
        if (paper === 1) {
            filter.$or = [{ paper: 1 }, { paper: { $exists: false } }];
        }
        else {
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
        if (from !== undefined)
            filter.year.$gte = from;
        if (to !== undefined)
            filter.year.$lte = to;
    }
    if (q && q.length > 0) {
        filter.text = { $regex: escapeRegex(q), $options: "i" };
    }
    if (difficulty === "easy") {
        filter.attemptCount = { $gte: 1 };
        filter.avgScorePct = { $gte: 75 };
    }
    else if (difficulty === "medium") {
        filter.attemptCount = { $gte: 1 };
        filter.avgScorePct = { $gte: 45, $lt: 75 };
    }
    else if (difficulty === "hard") {
        filter.attemptCount = { $gte: 1 };
        filter.avgScorePct = { $lt: 45 };
    }
    else if (difficulty === "hardest") {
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
            }
            else {
                filter.code = { $in: allowedCodes };
            }
        }
        const idConditions = {};
        if (bookmarked) {
            const userDoc = await User_models_js_1.User.findById(req.user.id).select("bookmarks").lean();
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
            const attemptedIds = await Attempt_models_js_1.Attempt.distinct("question", {
                user: req.user.id,
            });
            idConditions.$nin = attemptedIds;
        }
        if (Object.keys(idConditions).length > 0) {
            filter._id = idConditions;
        }
        const sortSpec = difficulty === "hardest"
            ? { avgScorePct: 1, attemptCount: -1, year: -1 }
            : { year: -1, variant: 1, question_number: 1 };
        const questions = await Questions_models_js_1.Question.find(filter)
            .select("-marking_scheme -correctOption -content.publicId")
            .sort(sortSpec)
            .skip((pageNum - 1) * limitNum)
            .limit(limitNum)
            .lean();
        const finalQuestions = difficulty === "hardest" && questions.length > 5
            ? questions.slice(0, Math.max(5, Math.ceil(questions.length * 0.2)))
            : questions;
        return res.status(200).json({
            message: "Questions found",
            questions: finalQuestions,
            page: pageNum,
            limit: limitNum,
        });
    }
    catch (error) {
        console.error("Get questions error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
const mistakeQuerySchema = zod_1.z.object({
    code: zod_1.z.coerce.number().int().min(1000).max(9999).optional(),
    paper: zod_1.z.coerce.number().int().min(1).max(9).optional(),
    limit: zod_1.z.coerce.number().int().min(1).max(100).default(25),
});
async function getMistakeQuestionsHandler(req, res) {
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
        const userObjectId = new mongoose_1.default.Types.ObjectId(req.user.id);
        const latestAttempts = await Attempt_models_js_1.Attempt.aggregate([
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
                        $match: paper === 1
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
    }
    catch (error) {
        console.error("Get mistake questions error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
async function getAdminQuestionsHandler(req, res) {
    const result = getQuestions_schema_js_1.getQuestionsSchema.safeParse(req.query);
    if (!result.success) {
        return res.status(400).json({
            message: "Invalid data",
            errors: result.error.flatten(),
        });
    }
    const { code, paper, topics, sessions, variants, from, to, state, page, limit } = result.data;
    const pageNum = page ?? 1;
    const limitNum = limit ?? 100;
    const filter = {};
    if (state === "unreviewed") {
        filter.state = { $ne: "reviewed" };
    }
    else if (state) {
        filter.state = state;
    }
    if (code !== undefined) {
        filter.code = code;
    }
    if (paper !== undefined) {
        if (paper === 1) {
            filter.$or = [{ paper: 1 }, { paper: { $exists: false } }];
        }
        else {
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
        if (from !== undefined)
            filter.year.$gte = from;
        if (to !== undefined)
            filter.year.$lte = to;
    }
    try {
        const [questions, total, reviewedCount] = await Promise.all([
            Questions_models_js_1.Question.find(filter)
                .sort({ createdAt: -1 })
                .skip((pageNum - 1) * limitNum)
                .limit(limitNum)
                .lean(),
            Questions_models_js_1.Question.countDocuments(filter),
            Questions_models_js_1.Question.countDocuments({ ...filter, state: "reviewed" }),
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
    }
    catch (error) {
        console.error("Admin get questions error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
async function getAdminQuestionByIdHandler(req, res) {
    const id = req.params.id;
    if (!OBJECT_ID_REGEX.test(id)) {
        return res.status(400).json({ message: "Invalid question id" });
    }
    try {
        const question = await Questions_models_js_1.Question.findById(id);
        if (!question) {
            return res.status(404).json({ message: "Question not found" });
        }
        return res.status(200).json({ message: "Question found", question });
    }
    catch (error) {
        console.error("Admin get question by id error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
async function getPublicCatalogHandler(_req, res) {
    try {
        const cached = (0, catalogCache_js_1.getCachedCatalog)();
        if (cached) {
            return res.status(200).json(cached);
        }
        const [topicAgg, sampleQuestion] = await Promise.all([
            Questions_models_js_1.Question.aggregate([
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
            Questions_models_js_1.Question.findOne({ state: "reviewed" })
                .sort({ year: -1, createdAt: -1 })
                .select("subject code paper year session variant question_number questionType topic marks text content.url marking_scheme.url")
                .lean(),
        ]);
        const key = (code, paper, topic) => `${code}:${paper}:${topic}`;
        const byKey = new Map(topicAgg.map((r) => [key(r._id.code, r._id.paper, r._id.topic), r]));
        const byTopic = new Map();
        for (const row of topicAgg) {
            const existing = byTopic.get(row._id.topic);
            if (!existing) {
                byTopic.set(row._id.topic, {
                    count: row.count,
                    minYear: row.minYear,
                    maxYear: row.maxYear,
                });
            }
            else {
                existing.count += row.count;
                existing.minYear = existing.minYear === null ? row.minYear : Math.min(existing.minYear, row.minYear);
                existing.maxYear = existing.maxYear === null ? row.maxYear : Math.max(existing.maxYear, row.maxYear);
            }
        }
        const subjects = syllabus_js_1.SYLLABUS_SUBJECTS.map((subj) => {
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
                const mins = paperTopics.map((t) => t.minYear).filter((y) => y !== null);
                const maxs = paperTopics.map((t) => t.maxYear).filter((y) => y !== null);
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
            const mins = papers.map((p) => p.minYear).filter((y) => y !== null);
            const maxs = papers.map((p) => p.maxYear).filter((y) => y !== null);
            return {
                code: subj.code,
                name: subj.name,
                count: subjCount,
                minYear: mins.length ? Math.min(...mins) : null,
                maxYear: maxs.length ? Math.max(...maxs) : null,
                papers,
            };
        });
        const topics = Questions_models_js_1.TOPICS.map((slug) => {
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
        (0, catalogCache_js_1.setCachedCatalog)(payload);
        return res.status(200).json(payload);
    }
    catch (error) {
        console.error("Public catalog error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
async function getMarkingSchemeHandler(req, res) {
    const id = req.params.id;
    if (!OBJECT_ID_REGEX.test(id)) {
        return res.status(400).json({
            message: "Invalid question id",
        });
    }
    try {
        const query = req.user?.role === "admin" ? { _id: id } : { _id: id, state: "reviewed" };
        const question = await Questions_models_js_1.Question.findOne(query).select("code marking_scheme marks questionType correctOption");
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
    }
    catch (error) {
        console.error("Get marking scheme error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
async function reviewQuestionHandler(req, res) {
    const id = req.params.id;
    if (!OBJECT_ID_REGEX.test(id)) {
        return res.status(400).json({
            message: "Invalid question id",
        });
    }
    try {
        const question = await Questions_models_js_1.Question.findByIdAndUpdate(id, { state: "reviewed" }, { returnDocument: "after" });
        if (!question) {
            return res.status(404).json({
                message: "Question not found",
            });
        }
        (0, catalogCache_js_1.invalidateCatalogCache)();
        return res.status(200).json({
            message: "Question marked reviewed",
            question,
        });
    }
    catch (error) {
        console.error("Review question error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
const reviewAllSchema = zod_1.z.object({
    code: zod_1.z.coerce.number().int().min(1000).max(9999).optional(),
    paper: zod_1.z.coerce.number().int().min(1).max(9).optional(),
});
async function reviewAllQuestionsHandler(req, res) {
    const parsed = reviewAllSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
        return res.status(400).json({
            message: "Invalid filter",
            errors: parsed.error.flatten(),
        });
    }
    try {
        const { code, paper } = parsed.data;
        const filter = { state: { $ne: "reviewed" } };
        if (code !== undefined)
            filter.code = code;
        if (paper !== undefined) {
            if (paper === 1) {
                filter.$or = [{ paper: 1 }, { paper: { $exists: false } }];
            }
            else {
                filter.paper = paper;
            }
        }
        const result = await Questions_models_js_1.Question.updateMany(filter, { $set: { state: "reviewed" } });
        if (result.modifiedCount > 0) {
            (0, catalogCache_js_1.invalidateCatalogCache)();
        }
        console.info("[ADMIN_AUDIT]", JSON.stringify({
            action: "review_all_questions",
            actorId: req.user?.id,
            code: code ?? "all",
            paper: paper ?? "all",
            approvedCount: result.modifiedCount,
            at: new Date().toISOString(),
        }));
        return res.status(200).json({
            message: `Approved ${result.modifiedCount} question${result.modifiedCount === 1 ? "" : "s"}`,
            approvedCount: result.modifiedCount,
        });
    }
    catch (error) {
        console.error("Review all questions error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
async function updateQuestionHandler(req, res) {
    const id = req.params.id;
    if (!OBJECT_ID_REGEX.test(id)) {
        return res.status(400).json({
            message: "Invalid question id",
        });
    }
    const newlyUploadedPublicIds = [];
    try {
        const result = createQuestion_schema_js_1.updateQuestionSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: result.error.flatten(),
            });
        }
        const existing = await Questions_models_js_1.Question.findById(id);
        if (!existing) {
            return res.status(404).json({
                message: "Question not found",
            });
        }
        const files = req.files;
        const contentFile = files?.content?.[0];
        const markingSchemeFile = files?.marking_scheme?.[0];
        if ((contentFile && !(0, upload_middleware_js_1.isAllowedImageBuffer)(contentFile.buffer)) ||
            (markingSchemeFile && !(0, upload_middleware_js_1.isAllowedImageBuffer)(markingSchemeFile.buffer))) {
            return res.status(400).json({
                message: "Uploaded files must be valid PNG, JPEG, or WebP images",
            });
        }
        const updateData = { ...result.data };
        const effectiveType = result.data.questionType ?? existing.questionType ?? "structured";
        const effectiveCorrectOption = result.data.correctOption ?? existing.correctOption;
        if (effectiveType === "mcq" && !effectiveCorrectOption) {
            return res.status(400).json({
                message: "correctOption (A, B, C, or D) is required for MCQ questions",
            });
        }
        const oldPublicIdsToDelete = [];
        if (contentFile) {
            const newContent = await (0, cloudinaryUpload_js_1.uploadBufferToCloudinary)(contentFile.buffer);
            newlyUploadedPublicIds.push(newContent.publicId);
            oldPublicIdsToDelete.push(existing.content.publicId);
            updateData.content = newContent;
        }
        if (markingSchemeFile) {
            const newMarkingScheme = await (0, cloudinaryUpload_js_1.uploadBufferToCloudinary)(markingSchemeFile.buffer);
            newlyUploadedPublicIds.push(newMarkingScheme.publicId);
            if (existing.marking_scheme?.publicId) {
                oldPublicIdsToDelete.push(existing.marking_scheme.publicId);
            }
            updateData.marking_scheme = newMarkingScheme;
        }
        const question = await Questions_models_js_1.Question.findByIdAndUpdate(id, { $set: updateData }, { returnDocument: "after" });
        // Only delete old assets AFTER the database update succeeds
        if (oldPublicIdsToDelete.length > 0) {
            await Promise.allSettled(oldPublicIdsToDelete.map((pid) => (0, cloudinaryUpload_js_1.deleteFromCloudinary)(pid)));
        }
        (0, catalogCache_js_1.invalidateCatalogCache)();
        return res.status(200).json({
            message: "Question updated",
            question,
        });
    }
    catch (error) {
        if (newlyUploadedPublicIds.length > 0) {
            await Promise.allSettled(newlyUploadedPublicIds.map((pid) => (0, cloudinaryUpload_js_1.deleteFromCloudinary)(pid)));
        }
        console.error("Update question error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
async function deleteQuestionHandler(req, res) {
    const id = req.params.id;
    if (!OBJECT_ID_REGEX.test(id)) {
        return res.status(400).json({
            message: "Invalid question id",
        });
    }
    try {
        const existing = await Questions_models_js_1.Question.findById(id);
        if (!existing) {
            return res.status(404).json({
                message: "Question not found",
            });
        }
        await Questions_models_js_1.Question.findByIdAndDelete(id);
        const toDelete = [existing.content.publicId];
        if (existing.marking_scheme?.publicId) {
            toDelete.push(existing.marking_scheme.publicId);
        }
        await Promise.allSettled(toDelete.map((pid) => (0, cloudinaryUpload_js_1.deleteFromCloudinary)(pid)));
        (0, catalogCache_js_1.invalidateCatalogCache)();
        return res.status(200).json({
            message: "Question deleted",
        });
    }
    catch (error) {
        console.error("Delete question error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
