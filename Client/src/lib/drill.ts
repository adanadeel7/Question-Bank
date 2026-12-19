import { getQuestionsRequest, type ApiQuestion } from "./api";

export async function buildDrillQuestions(
  topicValues: string[],
  limit = 8,
  component?: { code?: number; paper?: number },
): Promise<ApiQuestion[]> {
  const results = await Promise.all(
    topicValues.map((v) =>
      getQuestionsRequest({
        code: component?.code,
        paper: component?.paper,
        topics: [v],
        unseen: true,
      }),
    ),
  );
  const seen = new Set<string>();
  const pool: ApiQuestion[] = [];
  for (const r of results) {
    for (const q of r.questions) {
      if (!seen.has(q._id)) {
        seen.add(q._id);
        pool.push(q);
      }
    }
  }
  return pool.slice(0, limit);
}
