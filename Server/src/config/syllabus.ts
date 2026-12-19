import syllabusData from "./syllabus.json" with { type: "json" };

export interface SyllabusTopic {
  value: string;
  label: string;
}

export interface SyllabusPaper {
  paper: number;
  name: string;
  shortName: string;
  topics: readonly SyllabusTopic[];
}

export interface SyllabusSubject {
  code: number;
  name: string;
  papers: readonly SyllabusPaper[];
}

export const SYLLABUS_SUBJECTS: readonly SyllabusSubject[] = syllabusData;

export const ALL_TOPICS = Array.from(
  new Set(SYLLABUS_SUBJECTS.flatMap((s) => s.papers.flatMap((p) => p.topics.map((t) => t.value)))),
) as [string, ...string[]];

export type Topic = string;

export function getSubjectByCode(code: number): SyllabusSubject | undefined {
  return SYLLABUS_SUBJECTS.find((s) => s.code === code);
}
