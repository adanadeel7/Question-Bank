import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  deleteQuestionRequest,
  getAdminQuestionsRequest,
  reviewAllQuestionsRequest,
  reviewQuestionRequest,
  type ApiQuestion,
} from "../../lib/api";
import { SYLLABUS_SUBJECTS, topicLabel } from "../../lib/topics";
import { AdminHeader } from "../../components/admin/AdminHeader";

export function AdminIngestionQueue() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [subjectFilter, setSubjectFilter] = useState<string>(searchParams.get("code") ?? "all");

  const [queue, setQueue] = useState<ApiQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [i, setI] = useState(0);
  const [approved, setApproved] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [noteColor, setNoteColor] = useState("var(--color-admin-graphite)");
  const [elapsedMins, setElapsedMins] = useState(1);

  useEffect(() => {
    const timer = window.setInterval(() => setElapsedMins((m) => m + 1), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getAdminQuestionsRequest({
      state: "unreviewed",
      code: subjectFilter === "all" ? undefined : Number(subjectFilter),
      limit: 1000,
    })
      .then((res) => {
        if (!cancelled) {
          setQueue(res.questions.filter((q) => q.state !== "reviewed"));
          setI(0);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load review queue");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [subjectFilter]);

  function handleSubjectChange(next: string) {
    setSubjectFilter(next);
    const nextParams = new URLSearchParams(searchParams);
    if (next === "all") nextParams.delete("code");
    else nextParams.set("code", next);
    setSearchParams(nextParams, { replace: true });
  }

  const q = queue.length > 0 ? queue[i % queue.length] : null;
  const totalSession = queue.length + approved;
  const rate = (approved / elapsedMins).toFixed(1);

  function move(d: number) {
    if (queue.length === 0) return;
    setI((prev) => (prev + d + queue.length) % queue.length);
    setNote("");
    setNoteColor("var(--color-admin-graphite)");
  }

  async function handleApproveAll() {
    if (queue.length === 0 || busy) return;
    const scopeLabel =
      subjectFilter === "all"
        ? `all ${queue.length} unreviewed questions across all subjects`
        : `all ${queue.length} unreviewed questions for subject ${subjectFilter}`;
    if (!window.confirm(`Approve ${scopeLabel}? They will go live to students immediately.`)) {
      return;
    }

    setBusy(true);
    setNote("");
    try {
      const res = await reviewAllQuestionsRequest(
        subjectFilter === "all" ? undefined : { code: Number(subjectFilter) },
      );
      setApproved((v) => v + res.approvedCount);
      setQueue([]);
      setI(0);
      setNote(`Approved ${res.approvedCount} questions — now live to students.`);
      setNoteColor("var(--color-admin-ink)");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Could not approve all questions");
      setNoteColor("var(--color-ember)");
    } finally {
      setBusy(false);
    }
  }

  async function act(kind: "approve" | "edit" | "delete" | "skip") {
    if (!q || busy) return;

    if (kind === "edit") {
      navigate(`/admin/questions/${q._id}/edit`, { state: { question: q } });
      return;
    }

    if (kind === "skip") {
      setSkipped((v) => v + 1);
      setNote(`Skipped Q${q.question_number}, stays in the queue.`);
      setNoteColor("var(--color-admin-graphite)");
      setI((prev) => (prev + 1) % queue.length);
      return;
    }

    if (kind === "delete") {
      const label = `${q.code} P${q.paper ?? 1}V${q.variant} · ${q.session} ${q.year} · Q${q.question_number}`;
      if (!window.confirm(`Delete ${label} permanently?`)) return;
      setBusy(true);
      try {
        await deleteQuestionRequest(q._id);
        setQueue((prev) => prev.filter((item) => item._id !== q._id));
        setI(0);
        setNote(`Deleted Q${q.question_number}.`);
        setNoteColor("var(--color-ember)");
      } catch (err) {
        setNote(err instanceof Error ? err.message : "Could not delete question");
        setNoteColor("var(--color-ember)");
      } finally {
        setBusy(false);
      }
      return;
    }

    // approve
    setBusy(true);
    try {
      await reviewQuestionRequest(q._id);
      setApproved((v) => v + 1);
      setQueue((prev) => prev.filter((item) => item._id !== q._id));
      setI(0);
      setNote(`Approved Q${q.question_number}, now live to students.`);
      setNoteColor("var(--color-admin-ink)");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Could not approve question");
      setNoteColor("var(--color-ember)");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (target && /input|textarea|select/i.test(target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === "a" || e.key === "Enter") {
        e.preventDefault();
        void act("approve");
      } else if (k === "e" || k === "c") {
        e.preventDefault();
        void act("edit");
      } else if (k === "s") {
        e.preventDefault();
        void act("skip");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        move(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        move(-1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const progressPct = totalSession > 0 ? ((approved / totalSession) * 100).toFixed(1) : "100";

  return (
    <div className="min-h-screen bg-admin-paper font-body text-[14px] text-admin-ink">
      <AdminHeader
        active="queue"
        rightSlot={
          <div className="flex items-center gap-3.5">
            <select
              value={subjectFilter}
              onChange={(e) => handleSubjectChange(e.target.value)}
              aria-label="Filter queue by subject"
              className="cursor-pointer border border-[#3A4354] bg-[#222834] px-2 py-1 text-xs font-medium text-[#E8EBEF]"
            >
              <option value="all">All subjects</option>
              {SYLLABUS_SUBJECTS.map((s) => (
                <option key={s.code} value={String(s.code)}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
            <span className="text-[13px] text-[#9AA4B0] [font-variant-numeric:tabular-nums] max-[720px]:hidden">
              {approved} approved ({rate}/min)
            </span>
            <div className="flex items-baseline gap-1.5 [font-variant-numeric:tabular-nums]">
              <span className="font-display text-lg font-semibold">{queue.length}</span>
              <span className="text-[13px] text-[#9AA4B0]">remaining</span>
            </div>
          </div>
        }
      />
      <div className="h-[3px] bg-[#2A3140]">
        <div className="h-full bg-cobalt transition-[width] duration-200" style={{ width: `${progressPct}%` }} />
      </div>

      {loading && <div className="p-8 text-admin-graphite">Loading unreviewed questions…</div>}
      {error && <div className="p-8 text-ember">{error}</div>}

      {!loading && !error && !q && (
        <main className="mx-auto max-w-[720px] px-5 py-16 text-center">
          <h1 className="font-display text-2xl font-semibold">Review queue is clear</h1>
          <p className="mt-2 text-admin-graphite">
            {subjectFilter === "all"
              ? "Every uploaded question has been reviewed and published to students."
              : "No unreviewed questions left for this subject."}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {subjectFilter !== "all" && (
              <button
                type="button"
                onClick={() => handleSubjectChange("all")}
                className="cursor-pointer border border-admin-line bg-surface px-5 py-2.5 text-sm font-medium text-admin-ink"
              >
                Show all subjects
              </button>
            )}
            <Link to="/admin/questions/new" className="bg-cobalt px-5 py-2.5 text-sm font-semibold text-cobalt-ink hover:bg-cobalt-press hover:no-underline">
              Add a question
            </Link>
            <Link to="/admin/questions/all" className="border border-admin-line bg-surface px-5 py-2.5 text-sm font-medium text-admin-ink hover:no-underline">
              Browse all questions
            </Link>
          </div>
        </main>
      )}

      {!loading && !error && q && (
        <>
          <main className="mx-auto grid min-h-[calc(100vh-116px)] max-w-[1500px] grid-cols-[minmax(0,1.35fr)_minmax(340px,0.75fr)] border border-admin-line bg-surface max-[980px]:grid-cols-1">
            <section className="min-w-0 p-5">
              <div className="mb-3 flex flex-wrap items-baseline gap-x-[18px] gap-y-2">
                <span className="text-[13px] font-semibold [font-variant-numeric:tabular-nums]">
                  Item {(i % queue.length) + 1} of {queue.length}
                </span>
                <span className="text-[13px] text-admin-graphite [font-variant-numeric:tabular-nums]">
                  {q.subject} {q.code} · P{q.paper ?? 1}V{q.variant} · {q.session} {q.year} · Q{q.question_number}
                </span>
                <span className="ml-auto text-[13px] text-ember">State: {q.state}</span>
              </div>

              <div className="border border-admin-line bg-white p-3">
                <img
                  src={q.content.url}
                  alt={`Question ${q.question_number}`}
                  className="mx-auto max-h-[380px] w-full object-contain"
                />
              </div>

              {q.marking_scheme?.url && (
                <div className="mt-4">
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-admin-graphite">
                    Attached marking scheme
                  </div>
                  <div className="border border-admin-line bg-white p-3">
                    <img
                      src={q.marking_scheme.url}
                      alt="Marking scheme"
                      className="mx-auto max-h-[260px] w-full object-contain"
                    />
                  </div>
                </div>
              )}
            </section>

            <aside className="flex flex-col border-l border-admin-line p-5 max-[980px]:border-l-0 max-[980px]:border-t">
              <h2 className="mb-3 font-display text-[15px] font-semibold">Question metadata</h2>
              <div className="border-t border-admin-line">
                {[
                  { label: "Subject", value: `${q.subject} ${q.code}` },
                  { label: "Component", value: `Paper ${q.paper ?? 1} · Variant ${q.variant}` },
                  { label: "Session", value: q.session },
                  { label: "Year", value: String(q.year) },
                  { label: "Question", value: `Q${q.question_number}` },
                  { label: "Marks", value: String(q.marks) },
                  ...(q.questionType === "mcq"
                    ? [{ label: "Correct MCQ", value: q.correctOption ?? "Missing" }]
                    : []),
                ].map((f) => (
                  <div
                    key={f.label}
                    className="grid grid-cols-[112px_minmax(0,1fr)] items-baseline gap-2.5 border-b border-admin-line py-2"
                  >
                    <span className="text-[13px] text-admin-graphite">{f.label}</span>
                    <span className="text-sm font-semibold [font-variant-numeric:tabular-nums]">{f.value}</span>
                  </div>
                ))}
              </div>

              <div className="py-3">
                <span className="text-[13px] text-admin-graphite">Topic</span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="border border-transparent bg-tint px-2.5 py-1.5 text-[13px] font-medium">
                    {topicLabel(q.topic)}
                  </span>
                </div>
              </div>

              <div className="py-2">
                <span className="text-[13px] text-admin-graphite">Extracted text</span>
                <p className="mt-1 max-h-[160px] overflow-y-auto whitespace-pre-wrap border border-admin-line bg-admin-paper p-2.5 text-xs leading-relaxed text-admin-ink">
                  {q.text}
                </p>
              </div>

              <div className="mt-auto pt-4 text-[13px] leading-[1.6] text-admin-graphite">
                Session so far: {approved} approved, {skipped} skipped. Approving publishes this question to students immediately.
              </div>
            </aside>
          </main>

          <footer className="sticky bottom-0 mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-2.5 gap-y-2 border-t-2 border-admin-ink bg-surface px-5 py-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void act("approve")}
              className="cursor-pointer border-none bg-cobalt px-[22px] py-3 font-body text-[15px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press active:translate-y-px disabled:opacity-50"
            >
              Approve <kbd className="ml-1.5 bg-white/20 px-1.5 py-0.5 font-display text-[11px] font-semibold">A</kbd>
            </button>
            <button
              type="button"
              disabled={busy || queue.length === 0}
              onClick={() => void handleApproveAll()}
              className="cursor-pointer border border-cobalt bg-transparent px-4 py-[11px] font-body text-sm font-semibold text-cobalt transition-colors hover:bg-tint disabled:opacity-50"
            >
              Approve all ({queue.length})
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void act("edit")}
              className="cursor-pointer border border-admin-line bg-transparent px-4 py-[11px] font-body text-sm font-medium text-admin-ink hover:border-admin-graphite"
            >
              Edit crop / tags <kbd className="ml-1.5 border border-admin-line px-1.5 py-0.5 font-display text-[11px] font-semibold">E</kbd>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void act("skip")}
              className="cursor-pointer border border-admin-line bg-transparent px-4 py-[11px] font-body text-sm font-medium text-admin-graphite hover:border-admin-graphite hover:text-admin-ink"
            >
              Skip <kbd className="ml-1.5 border border-admin-line px-1.5 py-0.5 font-display text-[11px] font-semibold">S</kbd>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void act("delete")}
              className="cursor-pointer border border-ember bg-transparent px-4 py-[11px] font-body text-sm font-medium text-ember hover:bg-[rgba(184,87,8,.08)]"
            >
              Delete
            </button>
            {note && <span className="ml-2 text-[13px]" style={{ color: noteColor }}>{note}</span>}
            <span className="ml-auto text-[13px] text-admin-graphite max-[640px]:hidden">Arrow keys move between items without deciding</span>
          </footer>
        </>
      )}
    </div>
  );
}
