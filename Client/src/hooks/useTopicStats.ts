import { useEffect, useState } from "react";
import {
  getMyStatsRequest,
  getPublicCatalogRequest,
  type ApiDailyActivity,
  type PublicCatalogResponse,
} from "../lib/api";
import { getTopicsForComponent } from "../lib/syllabus";

export interface TopicRow {
  name: string;
  value: string;
  attempted: number;
  total: number;
  marksScored: number;
  marksPossible: number;
  timeTaken: number;
  minPerMark: number | null;
  mastery: number;
}

export function useTopicStats(code = 9709, paper = 1) {
  const [rows, setRows] = useState<TopicRow[] | null>(null);
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [totalAttempted, setTotalAttempted] = useState(0);
  const [totalMarksScored, setTotalMarksScored] = useState(0);
  const [totalMarksPossible, setTotalMarksPossible] = useState(0);
  const [totalTimeTaken, setTotalTimeTaken] = useState(0);
  const [dailyActivity, setDailyActivity] = useState<ApiDailyActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    const componentTopics = getTopicsForComponent(code, paper);

    Promise.all([getMyStatsRequest(), getPublicCatalogRequest()])
      .then(([statsRes, catalogRes]) => {
        if (cancelled) return;
        setCatalog(catalogRes);
        const catalogPaper = catalogRes.subjects
          ?.find((s) => s.code === code)
          ?.papers.find((p) => p.paper === paper);

        const countMap = new Map<string, number>();
        if (catalogPaper) {
          for (const t of catalogPaper.topics) countMap.set(t.slug, t.count);
        } else {
          for (const t of catalogRes.topics) countMap.set(t.slug, t.count);
        }

        const merged: TopicRow[] = componentTopics.map((t) => {
          const scopedKey = `${code}:${paper}:${t.value}`;
          const scoped = statsRes.stats.topics[scopedKey];
          const legacy = code === 9709 && paper === 1 ? statsRes.stats.topics[t.value] : undefined;
          const s = {
            attempted: (scoped?.attempted ?? 0) + (legacy?.attempted ?? 0),
            marksScored: (scoped?.marksScored ?? 0) + (legacy?.marksScored ?? 0),
            marksPossible: (scoped?.marksPossible ?? 0) + (legacy?.marksPossible ?? 0),
            timeTaken: (scoped?.timeTaken ?? 0) + (legacy?.timeTaken ?? 0),
          };
          const minPerMark =
            s.marksPossible > 0 && s.timeTaken > 0
              ? Number((s.timeTaken / 60 / s.marksPossible).toFixed(2))
              : null;

          return {
            name: t.label,
            value: t.value,
            attempted: s.attempted,
            total: countMap.get(t.value) ?? 0,
            marksScored: s.marksScored,
            marksPossible: s.marksPossible,
            timeTaken: s.timeTaken,
            minPerMark,
            mastery: s.marksPossible > 0 ? Math.round((s.marksScored / s.marksPossible) * 100) : 0,
          };
        });
        setRows(merged);
        setTotalAttempted(statsRes.stats.totalAttempted);
        setTotalMarksScored(statsRes.stats.totalMarksScored);
        setTotalMarksPossible(statsRes.stats.totalMarksPossible);
        setTotalTimeTaken(statsRes.stats.totalTimeTaken ?? 0);
        setDailyActivity(statsRes.stats.dailyActivity ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load your stats");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [code, paper]);

  const overallMinPerMark =
    totalMarksPossible > 0 && totalTimeTaken > 0
      ? Number((totalTimeTaken / 60 / totalMarksPossible).toFixed(2))
      : null;

  return {
    rows,
    catalog,
    dailyActivity,
    totalAttempted,
    totalMarksScored,
    totalMarksPossible,
    totalTimeTaken,
    overallMinPerMark,
    loading,
    error,
  };
}
