import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getAdminQuestionsRequest, deleteQuestionRequest, reviewQuestionRequest, type ApiQuestion } from "../../lib/api";
import { SYLLABUS_SUBJECTS, TOPIC_OPTIONS, getPaper, getSubject, topicLabel } from "../../lib/topics";
import { AdminHeader } from "../../components/admin/AdminHeader";

const STATE_COLOR: Record<string, string> = {
  cropped: "var(--color-admin-graphite)",
  tagged: "var(--color-ember)",
  reviewed: "var(--color-admin-ink)",
};

export function AdminBrowseQuestions() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = searchParams.get("code") ?? "all";
  const initialPaper = searchParams.get("paper") ?? "all";

  const [questions, setQuestions] = useState<ApiQuestion[] | null>(null);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>(initialCode);
  const [paperFilter, setPaperFilter] = useState<string>(initialPaper);
  const [topicFilter, setTopicFilter] = useState("All topics");
  const [stateFilter, setStateFilter] = useState("All states");
  const [rowError, setRowError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const selectedSubject = useMemo(
    () => (subjectFilter === "all" ? null : getSubject(Number(subjectFilter))),
    [subjectFilter],
  );

  const availableTopics = useMemo(() => {
    if (!selectedSubject) return TOPIC_OPTIONS;
    if (paperFilter !== "all") {
      return getPaper(selectedSubject.code, Number(paperFilter)).topics;
    }
    const seen = new Set<string>();
    const list: { value: string; label: string }[] = [];
    for (const p of selectedSubject.papers) {
      for (const t of p.topics) {
        if (!seen.has(t.value)) {
          seen.add(t.value);
          list.push(t);
        }
      }
    }
    return list;
  }, [selectedSubject, paperFilter]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getAdminQuestionsRequest({
      page,
      limit: 100,
      code: subjectFilter === "all" ? undefined : Number(subjectFilter),
      paper: paperFilter === "all" ? undefined : Number(paperFilter),
      topics: topicFilter === "All topics" ? undefined : [topicFilter],
      state:
        stateFilter === "All states"
          ? undefined
          : (stateFilter as "cropped" | "tagged" | "reviewed" | "unreviewed"),
    })
      .then((res) => {
        if (cancelled) return;
        setQuestions(res.questions);
        setTotalCount(res.total ?? res.questions.length);
        setTotalPages(res.totalPages ?? 1);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load questions");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, subjectFilter, paperFilter, topicFilter, stateFilter]);

  const filtered = useMemo(() => {
    if (!questions) return [];
    return [...questions].sort((a, b) => b.year - a.year || a.question_number - b.question_number);
  }, [questions]);

  const states = ["unreviewed", "cropped", "tagged", "reviewed"];

  function handleSubjectChange(next: string) {
    setSubjectFilter(next);
    setPaperFilter("all");
    setTopicFilter("All topics");
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (next === "all") nextParams.delete("code");
    else nextParams.set("code", next);
    nextParams.delete("paper");
    setSearchParams(nextParams, { replace: true });
  }

  function handlePaperChange(next: string) {
    setPaperFilter(next);
    setTopicFilter("All topics");
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (next === "all") nextParams.delete("paper");
    else nextParams.set("paper", next);
    setSearchParams(nextParams, { replace: true });
  }

  function handleEdit(q: ApiQuestion) {
    navigate(`/admin/questions/${q._id}/edit`, { state: { question: q } });
  }

  async function handleReview(q: ApiQuestion) {
    setRowError("");
    setBusyId(q._id);
    try {
      await reviewQuestionRequest(q._id);
      setQuestions((prev) => prev && prev.map((x) => (x._id === q._id ? { ...x, state: "reviewed" } : x)));
    } catch (err) {
      setRowError(err instanceof Error ? err.message : "Could not mark this question reviewed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(q: ApiQuestion) {
    const label = `${q.code} P${q.paper ?? 1}V${q.variant} · ${q.session} ${q.year} · Q${q.question_number}`;
    if (!window.confirm(`Delete ${label}? This removes it and its images permanently.`)) return;

    setRowError("");
    setBusyId(q._id);
    try {
      await deleteQuestionRequest(q._id);
      setQuestions((prev) => prev && prev.filter((x) => x._id !== q._id));
      setTotalCount((c) => Math.max(0, c - 1));
    } catch (err) {
      setRowError(err instanceof Error ? err.message : "Could not delete this question");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen bg-admin-paper font-body text-[14px] text-admin-ink">
      <AdminHeader active="all" />

      <main className="mx-auto max-w-[1160px] px-5 py-8">
        <div className="mb-1 flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-2xl font-semibold">All questions</h1>
          {questions && (
            <span className="text-[13px] text-admin-graphite [font-variant-numeric:tabular-nums]">
              Showing {filtered.length} of {totalCount} (Page {page} of {totalPages})
            </span>
          )}
        </div>
        <p className="mb-5 text-[13px] text-admin-graphite">
          Filter and manage questions across all subjects, papers, topics, and review states.
        </p>

        <div className="mb-4 flex flex-wrap gap-2">
          <select
            value={subjectFilter}
            onChange={(e) => handleSubjectChange(e.target.value)}
            className="cursor-pointer border border-admin-line bg-surface px-2.5 py-2 text-sm font-medium"
          >
            <option value="all">All subjects</option>
            {SYLLABUS_SUBJECTS.map((s) => (
              <option key={s.code} value={String(s.code)}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>

          {selectedSubject && (
            <select
              value={paperFilter}
              onChange={(e) => handlePaperChange(e.target.value)}
              className="cursor-pointer border border-admin-line bg-surface px-2.5 py-2 text-sm font-medium"
            >
              <option value="all">All papers</option>
              {selectedSubject.papers.map((p) => (
                <option key={p.paper} value={String(p.paper)}>
                  {p.shortName}
                </option>
              ))}
            </select>
          )}

          <select
            value={topicFilter}
            onChange={(e) => {
              setTopicFilter(e.target.value);
              setPage(1);
            }}
            className="cursor-pointer border border-admin-line bg-surface px-2.5 py-2 text-sm font-medium"
          >
            <option value="All topics">All topics</option>
            {availableTopics.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setPage(1);
            }}
            className="cursor-pointer border border-admin-line bg-surface px-2.5 py-2 text-sm font-medium"
          >
            {["All states", ...states].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {loading && <p className="text-admin-graphite">Loading…</p>}
        {error && <p className="text-ember">{error}</p>}
        {rowError && <p className="mb-3 text-sm text-ember">{rowError}</p>}

        {!loading && !error && questions && (
          <>
            {filtered.length === 0 ? (
              <p className="py-8 text-sm text-admin-graphite">No questions match these filters.</p>
            ) : (
              <div className="border-t border-admin-line">
                <div className="grid grid-cols-[64px_1fr_170px_70px_90px_auto] gap-3 border-b border-admin-line py-2 text-xs font-semibold text-admin-graphite">
                  <span>Crop</span>
                  <span>Reference</span>
                  <span>Topic</span>
                  <span className="text-right">Marks</span>
                  <span className="text-right">State</span>
                  <span></span>
                </div>
                {filtered.map((q) => (
                  <div key={q._id} className="grid grid-cols-[64px_1fr_170px_70px_90px_auto] items-center gap-3 border-b border-admin-line py-2.5">
                    <img src={q.content.url} alt="" className="h-10 w-14 border border-admin-line object-cover" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium [font-variant-numeric:tabular-nums]">
                        {q.subject} {q.code} · P{q.paper ?? 1}V{q.variant} · {q.session} {q.year} · Q{q.question_number}
                      </div>
                      {q.questionType === "mcq" && (
                        <div className="text-xs text-admin-graphite">
                          MCQ · Answer: {q.correctOption ?? "—"}
                        </div>
                      )}
                    </div>
                    <span className="text-sm">{topicLabel(q.topic)}</span>
                    <span className="text-right text-sm [font-variant-numeric:tabular-nums]">{q.marks}</span>
                    <span className="text-right text-[13px] font-semibold" style={{ color: STATE_COLOR[q.state] ?? "var(--color-admin-graphite)" }}>
                      {q.state}
                    </span>
                    <div className="flex items-center gap-2.5 whitespace-nowrap text-[13px] font-medium">
                      <button
                        type="button"
                        onClick={() => handleEdit(q)}
                        disabled={busyId === q._id}
                        className="cursor-pointer border-none bg-transparent p-0 text-cobalt hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Edit
                      </button>
                      {q.state !== "reviewed" && (
                        <button
                          type="button"
                          onClick={() => handleReview(q)}
                          disabled={busyId === q._id}
                          className="cursor-pointer border-none bg-transparent p-0 text-admin-ink hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Mark reviewed
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(q)}
                        disabled={busyId === q._id}
                        className="cursor-pointer border-none bg-transparent p-0 text-ember hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {totalPages > 1 && (
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-admin-line pt-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="cursor-pointer border border-admin-line bg-surface px-3.5 py-2 text-sm font-medium text-admin-ink hover:border-admin-graphite disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Previous
                </button>
                <span className="text-sm text-admin-graphite [font-variant-numeric:tabular-nums]">
                  Page {page} of {totalPages} ({totalCount} total)
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="cursor-pointer border border-admin-line bg-surface px-3.5 py-2 text-sm font-medium text-admin-ink hover:border-admin-graphite disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
