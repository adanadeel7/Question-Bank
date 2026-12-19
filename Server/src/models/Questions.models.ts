import mongoose from "mongoose";
import { ALL_TOPICS, type Topic } from "../config/syllabus.js";

export const TOPICS = ALL_TOPICS;
export type { Topic };

const STATES = ["cropped", "tagged", "reviewed"] as const;
type State = (typeof STATES)[number];

export const QUESTION_TYPES = ["structured", "mcq"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const MCQ_OPTIONS = ["A", "B", "C", "D"] as const;
export type McqOption = (typeof MCQ_OPTIONS)[number];

interface questionInterface {
  subject: string;
  code: number;
  paper: number;
  year: number;
  session: string;
  variant: number;
  question_number: number;
  questionType: QuestionType;
  correctOption?: McqOption;
  content: {
    url: string;
    publicId: string;
  };
  text: string;
  marking_scheme?: {
    url: string;
    publicId: string;
  };
  topic: Topic;
  state: State;
  marks: number;
  attemptCount?: number;
  avgScorePct?: number | null;
}

const questionModel = new mongoose.Schema<questionInterface>(
  {
    subject: {
      type: String,
      required: true,
    },
    code: {
      type: Number,
      required: true,
    },
    paper: {
      type: Number,
      default: 1,
    },
    year: {
      type: Number,
      required: true,
    },
    session: {
      type: String,
      required: true,
    },
    variant: {
      type: Number,
      required: true,
    },
    question_number: {
      type: Number,
      required: true,
    },
    questionType: {
      type: String,
      enum: QUESTION_TYPES,
      default: "structured",
    },
    correctOption: {
      type: String,
      enum: MCQ_OPTIONS,
      default: undefined,
    },
    content: {
      url: { type: String, required: true },
      publicId: { type: String, required: true },
    },
    text: {
      type: String,
      required: true,
    },
    marking_scheme: {
      url: { type: String },
      publicId: { type: String },
    },
    topic: {
      type: String,
      enum: TOPICS,
      required: true,
    },
    state: {
      type: String,
      enum: STATES,
      required: true,
    },
    marks: {
      type: Number,
      required: true,
    },
    attemptCount: {
      type: Number,
      default: 0,
    },
    avgScorePct: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

questionModel.index({ state: 1, code: 1, paper: 1, topic: 1, year: -1 });
questionModel.index({ state: 1, topic: 1, year: -1 });
questionModel.index({ state: 1, createdAt: -1 });
questionModel.index({ state: 1, avgScorePct: 1 });
questionModel.index({ text: "text" });
questionModel.index(
  { code: 1, paper: 1, year: 1, session: 1, variant: 1, question_number: 1 },
  { unique: true },
);

export const Question = mongoose.model<questionInterface>("Question", questionModel);
