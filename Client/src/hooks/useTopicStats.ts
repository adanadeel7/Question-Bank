import { useEffect, useState } from "react";
import {
  getMyStatsRequest,
  getPublicCatalogRequest,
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
  mastery: number;
}

export function useTopicStats(code = 9709, paper = 1) {
  const [rows, setRows] = useState<TopicRow[] | null>(null);
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [totalAttempted, setTotalAttempted] = useState(0);
  const [totalMarksScored, setTotalMarksScored] = useState(0);
  const [totalMarksPossible, setTotalMarksPossible] = useState(0);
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
          const s = statsRes.stats.topics[scopedKey] ??
            statsRes.stats.topics[t.value] ?? {
              attempted: 0,
              marksScored: 0,
              marksPossible: 0,
            };
          return {
            name: t.label,
            value: t.value,
            attempted: s.attempted,
            total: countMap.get(t.value) ?? 0,
            marksScored: s.marksScored,
            marksPossible: s.marksPossible,
            mastery: s.marksPossible > 0 ? Math.round((s.marksScored / s.marksPossible) * 100) : 0,
          };
        });
        setRows(merged);
        setTotalAttempted(statsRes.stats.totalAttempted);
        setTotalMarksScored(statsRes.stats.totalMarksScored);
        setTotalMarksPossible(statsRes.stats.totalMarksPossible);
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

  return { rows, catalog, totalAttempted, totalMarksScored, totalMarksPossible, loading, error };
}
