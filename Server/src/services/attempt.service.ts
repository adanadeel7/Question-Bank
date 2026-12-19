import mongoose from "mongoose";
import { Attempt } from "../models/Attempt.models.js";
import { UserStats } from "../models/userStats.models.js";
import { Question, type McqOption, type QuestionType } from "../models/Questions.models.js";

export interface GradeableQuestion {
  _id: mongoose.Types.ObjectId;
  code: number;
  paper?: number;
  topic: string;
  marks: number;
  questionType?: QuestionType;
  correctOption?: McqOption;
}

export class AttemptValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function componentTopicKey(code: number, paper: number | undefined, topic: string): string {
  return `${code}:${paper ?? 1}:${topic}`;
}

export function gradeAttempt(
  questionDoc: GradeableQuestion,
  input: { marksScored?: number; selectedOption?: McqOption },
): number {
  if (questionDoc.questionType === "mcq" && questionDoc.correctOption) {
    if (!input.selectedOption) {
      throw new AttemptValidationError("selectedOption is required for MCQ questions", 400);
    }
    return input.selectedOption === questionDoc.correctOption ? questionDoc.marks : 0;
  }

  if (input.marksScored === undefined) {
    throw new AttemptValidationError("marksScored is required for structured questions", 400);
  }
  if (input.marksScored > questionDoc.marks) {
    throw new AttemptValidationError(
      `marksScored cannot exceed the question's marks (${questionDoc.marks})`,
      400,
    );
  }
  return input.marksScored;
}

export async function recordAttempt(params: {
  userId: string;
  questionDoc: GradeableQuestion;
  finalMarksScored: number;
  timeTaken: number;
}) {
  const { userId, questionDoc, finalMarksScored, timeTaken } = params;
  const statsKey = componentTopicKey(questionDoc.code, questionDoc.paper, questionDoc.topic);

  const runWrites = async (session?: mongoose.ClientSession) => {
    const [attempt] = await Attempt.create(
      [
        {
          user: userId,
          question: questionDoc._id,
          marksScored: finalMarksScored,
          timeTaken,
        },
      ],
      session ? { session } : undefined,
    );

    await UserStats.findOneAndUpdate(
      { user: userId },
      {
        $inc: {
          totalAttempted: 1,
          totalMarksScored: finalMarksScored,
          totalMarksPossible: questionDoc.marks,
          totalTimeTaken: timeTaken,
          [`topics.${statsKey}.attempted`]: 1,
          [`topics.${statsKey}.marksScored`]: finalMarksScored,
          [`topics.${statsKey}.marksPossible`]: questionDoc.marks,
          [`topics.${statsKey}.timeTaken`]: timeTaken,
        },
      },
      session ? { upsert: true, session } : { upsert: true },
    );

    const scorePct =
      questionDoc.marks > 0 ? Math.round((finalMarksScored / questionDoc.marks) * 100) : 0;

    // Incrementally update empirical difficulty (attemptCount & running avgScorePct)
    await Question.updateOne(
      { _id: questionDoc._id },
      [
        {
          $set: {
            attemptCount: { $add: [{ $ifNull: ["$attemptCount", 0] }, 1] },
            avgScorePct: {
              $round: [
                {
                  $divide: [
                    {
                      $add: [
                        {
                          $multiply: [
                            { $ifNull: ["$avgScorePct", 0] },
                            { $ifNull: ["$attemptCount", 0] },
                          ],
                        },
                        scorePct,
                      ],
                    },
                    { $add: [{ $ifNull: ["$attemptCount", 0] }, 1] },
                  ],
                },
                0,
              ],
            },
          },
        },
      ],
      session ? { session } : undefined,
    );

    return attempt;
  };

  // Use a MongoDB transaction on replica sets (Atlas); fall back cleanly on standalone dev instances.
  const session = await mongoose.startSession();
  try {
    let created: Awaited<ReturnType<typeof runWrites>> | undefined;
    await session.withTransaction(async () => {
      created = await runWrites(session);
    });
    return created!;
  } catch (err: unknown) {
    const code = (err as { code?: number; codeName?: string })?.code;
    const msg = err instanceof Error ? err.message : "";
    if (code === 20 || msg.includes("Transaction numbers are only allowed on a replica set")) {
      return await runWrites();
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
