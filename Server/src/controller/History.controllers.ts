import { Request, Response } from "express";
import { History } from "../models/History.models.js";

const MAX_HISTORY_LIMIT = 100;
const DEFAULT_HISTORY_LIMIT = 50;

async function historyHandler(req: Request, res: Response) {
  try {
    const rawLimit = Number(req.query.limit);
    const rawPage = Number(req.query.page);
    const limit =
      Number.isInteger(rawLimit) && rawLimit >= 1
        ? Math.min(rawLimit, MAX_HISTORY_LIMIT)
        : DEFAULT_HISTORY_LIMIT;
    const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
    const skip = (page - 1) * limit;

    const findUser = await History.find({ user: req.user!.id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("question", "session year variant question_number topic marks")
      .lean();

    return res.status(200).json({
      message: "History found",
      history: findUser,
      page,
      limit,
    });
  } catch (error) {
    console.error("History fetch error:", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}

export { historyHandler };
