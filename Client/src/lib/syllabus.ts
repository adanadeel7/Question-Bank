import syllabusData from "./syllabus.json";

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

export const ALL_TOPIC_OPTIONS: SyllabusTopic[] = Array.from(
  new Map(
    SYLLABUS_SUBJECTS.flatMap((s) => s.papers.flatMap((p) => [...p.topics])).map((t) => [t.value, t]),
  ).values(),
);

export function getSubject(code: number): SyllabusSubject {
  return SYLLABUS_SUBJECTS.find((s) => s.code === code) ?? SYLLABUS_SUBJECTS[0];
}

export function getPaper(code: number, paperNum: number): SyllabusPaper {
  const subj = getSubject(code);
  return subj.papers.find((p) => p.paper === paperNum) ?? subj.papers[0];
}

export function getTopicsForComponent(code: number, paperNum: number): readonly SyllabusTopic[] {
  return getPaper(code, paperNum).topics;
}

export function topicLabel(value: string): string {
  return ALL_TOPIC_OPTIONS.find((t) => t.value === value)?.label ?? value;
}

export function getAccessibleSubjects(user?: {
  role?: "student" | "admin";
  subjects?: string[];
} | null): readonly SyllabusSubject[] {
  if (!user || user.role === "admin") return SYLLABUS_SUBJECTS;
  const allowed = new Set((user.subjects?.length ? user.subjects : ["9709"]).map(Number));
  const list = SYLLABUS_SUBJECTS.filter((s) => allowed.has(s.code));
  return list.length > 0 ? list : [SYLLABUS_SUBJECTS[0]];
}
