import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { NavRail } from "../components/NavRail";
import { ImageLightbox, type LightboxImage } from "../components/ImageLightbox";
import {
  createAttemptRequest,
  getMarkingSchemeRequest,
  getMyBookmarksRequest,
  toggleBookmarkRequest,
  type ApiQuestion,
  type McqOption,
} from "../lib/api";
import { topicLabel } from "../lib/topics";

const MCQ_OPTIONS: McqOption[] = ["A", "B", "C", "D"];

interface LocationState {
  questions?: ApiQuestion[];
}

export function PracticeSession() {
  const navigate = useNavigate();
  const location = useLocation();
  const questions = (location.state as LocationState | null)?.questions ?? [];
  const total = questions.length;

  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [markingScheme, setMarkingScheme] = useState<{ url: string } | null>(null);
  const [correctOption, setCorrectOption] = useState<McqOption | null>(null);
  const [selectedOption, setSelectedOption] = useState<McqOption | null>(null);
  const [markingSchemeError, setMarkingSchemeError] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [questionStartedAt, setQuestionStartedAt] = useState(() => Date.now());
  const [results, setResults] = useState<{ question: ApiQuestion; score: number | null }[]>([]);
  const [lightboxId, setLightboxId] = useState<"question" | "scheme" | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(() => new Set());
  const [bookmarkBusy, setBookmarkBusy] = useState(false);

  const q = questions[i];
  const isMcq = q?.questionType === "mcq";
  const isBookmarked = q ? bookmarkedIds.has(q._id) : false;

  useEffect(() => {
    let cancelled = false;
    getMyBookmarksRequest()
      .then((res) => {
        if (!cancelled) setBookmarkedIds(new Set(res.bookmarks));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleToggleBookmark() {
    if (!q || bookmarkBusy) return;
    setBookmarkBusy(true);
    try {
      const res = await toggleBookmarkRequest(q._id);
      setBookmarkedIds(new Set(res.bookmarks));
    } catch {
      // ignore transient toggle error
    } finally {
      setBookmarkBusy(false);
    }
  }

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  async function doReveal() {
    if (!q || revealed || revealing) return;
    setRevealing(true);
    setMarkingSchemeError("");
    try {
      const data = await getMarkingSchemeRequest(q._id);
      setMarkingScheme(data.marking_scheme);
      setCorrectOption(data.correctOption ?? null);
      setRevealed(true);
    } catch (err) {
      setMarkingSchemeError(err instanceof Error ? err.message : "Could not load the marking scheme");
    } finally {
      setRevealing(false);
    }
  }

  async function handleSelectMcq(option: McqOption) {
    if (!q || revealed || revealing) return;
    setSelectedOption(option);
    setRevealing(true);
    setMarkingSchemeError("");
    try {
      const data = await getMarkingSchemeRequest(q._id);
      const official = data.correctOption ?? null;
      setCorrectOption(official);
      setMarkingScheme(data.marking_scheme);
      setRevealed(true);
      if (official) {
        setScore(option === official ? q.marks : 0);
      }
    } catch (err) {
      setSelectedOption(null);
      setMarkingSchemeError(err instanceof Error ? err.message : "Could not check answer");
    } finally {
      setRevealing(false);
    }
  }

  async function doNext() {
    if (!q) return;

    if (score !== null) {
      setSubmitting(true);
      setSubmitError("");
      try {
        await createAttemptRequest({
          question: q._id,
          ...(isMcq && selectedOption ? { selectedOption } : { marksScored: score }),
          timeTaken: Math.round((Date.now() - questionStartedAt) / 1000),
        });
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : "Could not save this attempt");
      } finally {
        setSubmitting(false);
      }
    }

    const updatedResults = [...results, { question: q, score }];
    setResults(updatedResults);

    if (i + 1 >= total) {
      navigate("/session/summary", { state: { results: updatedResults, durationSeconds: seconds } });
      return;
    }
    setI((prev) => prev + 1);
    setRevealed(false);
    setMarkingScheme(null);
    setCorrectOption(null);
    setSelectedOption(null);
    setMarkingSchemeError("");
    setSubmitError("");
    setScore(null);
    setLightboxId(null);
    setQuestionStartedAt(Date.now());
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (lightboxId !== null) return;
      const target = e.target as HTMLElement;
      if (target && /input|textarea/i.test(target.tagName)) return;

      if (e.key.toLowerCase() === "f" && q) {
        e.preventDefault();
        setLightboxId("question");
        return;
      }

      if (e.key.toLowerCase() === "b" && q) {
        e.preventDefault();
        void handleToggleBookmark();
        return;
      }

      if (isMcq) {
        const upper = e.key.toUpperCase();
        if (!revealed && (upper === "A" || upper === "B" || upper === "C" || upper === "D")) {
          e.preventDefault();
          void handleSelectMcq(upper as McqOption);
          return;
        }
        if ((e.key === "ArrowRight" || e.key === "Enter") && revealed && score !== null) {
          e.preventDefault();
          void doNext();
          return;
        }
        if (e.key.toLowerCase() === "s" && !revealed) {
          e.preventDefault();
          void doNext();
          return;
        }
        return;
      }

      if (e.key === "Enter" && !revealed) {
        e.preventDefault();
        void doReveal();
        return;
      }
      if (/^[0-9]$/.test(e.key) && revealed && q) {
        const n = parseInt(e.key, 10);
        if (n <= q.marks) {
          e.preventDefault();
          setScore(n);
        }
        return;
      }
      if (e.key === "ArrowRight" && score !== null) {
        e.preventDefault();
        void doNext();
        return;
      }
      if (e.key.toLowerCase() === "s" && !revealed) {
        e.preventDefault();
        void doNext();
        return;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (total === 0) {
    return (
      <div className="grid min-h-screen grid-cols-[76px_minmax(0,1fr)] bg-paper font-body text-ink max-[760px]:grid-cols-1">
        <NavRail />
        <main className="flex flex-col items-center justify-center gap-4 px-10 text-center">
          <h1 className="font-display text-2xl font-semibold">No active session</h1>
          <p className="text-graphite">Select topics in the session builder to load questions.</p>
          <button
            type="button"
            onClick={() => navigate("/topics")}
            className="cursor-pointer rounded-lg border-none bg-cobalt px-6 py-3 font-body text-base font-semibold text-cobalt-ink hover:bg-cobalt-press"
          >
            Open session builder
          </button>
        </main>
      </div>
    );
  }

  const keys = isMcq
    ? [
        { key: "A–D", choose: "Pick an answer" },
        { key: "Enter / →", choose: "Next question" },
        { key: "F", choose: "Full screen" },
        { key: "S", choose: "Skip" },
      ]
    : [
        { key: "Enter", choose: "Show marking scheme" },
        { key: "0–9", choose: "Enter your marks" },
        { key: "→", choose: "Next question" },
        { key: "F", choose: "Full screen" },
        { key: "S", choose: "Skip" },
      ];

  const lightboxImages: LightboxImage[] = q
    ? [
        {
          id: "question",
          label: `Question ${q.question_number}`,
          url: q.content.url,
          alt: `Question ${q.question_number}`,
        },
        ...(!isMcq && revealed && markingScheme
          ? [
              {
                id: "scheme",
                label: "Marking scheme",
                url: markingScheme.url,
                alt: `Marking scheme for Question ${q.question_number}`,
              },
            ]
          : []),
      ]
    : [];

  const segments = Array.from({ length: total }, (_, k) => ({
    bg: k < i ? "var(--color-cobalt)" : k === i ? "var(--color-cobalt-mid)" : "var(--color-line)",
  }));

  const pad = Array.from({ length: q.marks + 1 }, (_, n) => n);
  const frac = score === null ? 0 : score / q.marks;
  const scoreNote =
    score === null
      ? ""
      : frac === 1
        ? "Full marks — nailed it."
        : frac >= 0.7
          ? "Strong attempt recorded."
          : frac > 0
            ? "Partial marks — saved to Mistake Bank for later retry."
            : "Zero marks — saved to Mistake Bank so you can retry it.";

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return (
    <div className="grid min-h-screen grid-cols-[76px_minmax(0,1fr)] bg-paper font-body text-ink max-[760px]:grid-cols-1">
      <NavRail />

      <main className="max-w-[1520px] px-[34px] pb-[60px] pt-[26px] max-[760px]:px-4 max-[760px]:pb-24 max-[760px]:pt-3.5">
        <div className="flex items-center gap-[22px] pb-[22px]">
          <button
            type="button"
            onClick={() => navigate("/session/summary", { state: { results, durationSeconds: seconds } })}
            className="flex cursor-pointer items-center gap-[7px] rounded-lg border-none bg-transparent py-1.5 pr-2 font-body text-sm font-medium text-graphite hover:text-ink"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5m7-7-7 7 7 7" />
            </svg>
            End session
          </button>
          <div className="flex items-baseline gap-2 font-display [font-variant-numeric:tabular-nums]">
            <span className="text-[19px] font-semibold">{i + 1}</span>
            <span className="text-sm font-medium text-graphite">of {total}</span>
          </div>
          <div className="flex max-w-[420px] flex-1 gap-1">
            {segments.map((s, k) => (
              <span key={k} className="h-[5px] flex-1 rounded-sm transition-colors duration-200" style={{ background: s.bg }} />
            ))}
          </div>
          <span className="text-sm text-graphite [font-variant-numeric:tabular-nums]">
            {mins}:{String(secs).padStart(2, "0")}
          </span>
          {q.attemptCount !== undefined && q.attemptCount > 0 && q.avgScorePct != null && (
            <span
              title={`Empirical average score across ${q.attemptCount} student attempt${q.attemptCount === 1 ? "" : "s"}`}
              className="rounded border px-2 py-0.5 text-xs font-medium [font-variant-numeric:tabular-nums]"
              style={{
                borderColor: q.avgScorePct < 45 ? "var(--color-ember)" : "var(--color-line)",
                color: q.avgScorePct < 45 ? "var(--color-ember)" : "var(--color-graphite)",
              }}
            >
              {q.avgScorePct >= 75 ? "Easy" : q.avgScorePct >= 45 ? "Medium" : "Hard"} · {q.avgScorePct}%
            </span>
          )}
          <button
            type="button"
            disabled={bookmarkBusy}
            onClick={() => void handleToggleBookmark()}
            title="Flag this question for revision (B)"
            className="ml-auto flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50"
            style={{
              borderColor: isBookmarked ? "var(--color-cobalt)" : "var(--color-line)",
              background: isBookmarked ? "var(--color-tint)" : "transparent",
              color: isBookmarked ? "var(--color-cobalt)" : "var(--color-graphite)",
            }}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill={isBookmarked ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
            {isBookmarked ? "Bookmarked" : "Bookmark"}
          </button>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(330px,1fr))] items-start gap-[26px]">
          <section className="flex min-w-0 flex-col gap-4">
            <figure
              className="group relative m-0 overflow-hidden border border-line bg-surface shadow-sh2 transition-transform duration-[340ms]"
              style={{ transform: revealed && !isMcq ? "translateY(-6px)" : "none", transitionTimingFunction: "cubic-bezier(.2,.8,.2,1)" }}
            >
              <div
                className="relative aspect-[16/10] w-full cursor-zoom-in overflow-hidden bg-white"
                onClick={() => setLightboxId("question")}
              >
                <img src={q.content.url} alt={`Question ${q.question_number}`} className="h-full w-full object-contain" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxId("question");
                  }}
                  aria-label="View question full screen"
                  className="absolute right-2.5 top-2.5 flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface/95 px-2.5 py-1.5 text-xs font-semibold text-ink shadow-sm backdrop-blur-sm transition-colors hover:border-cobalt hover:text-cobalt"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                  </svg>
                  Full screen
                </button>
              </div>
            </figure>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-tint px-2.5 py-1.5 text-[13px] font-medium text-ink">{topicLabel(q.topic)}</span>
              <span className="text-[13px] text-graphite [font-variant-numeric:tabular-nums]">
                {q.code} P{q.paper ?? 1}V{q.variant} · {q.session} {q.year} · Q{q.question_number}
              </span>
              {isMcq && (
                <span className="rounded border border-line px-2 py-0.5 text-xs font-semibold text-graphite">
                  Multiple Choice
                </span>
              )}
            </div>

            {isMcq ? (
              <div className="rounded-xl border border-line bg-surface p-5 shadow-sh2">
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-[17px] font-semibold">
                    {revealed ? "Answer check" : "Choose your answer"}
                  </h2>
                  {!revealed && <span className="text-xs text-graphite">Press A, B, C, or D</span>}
                </div>

                <div className="grid grid-cols-4 gap-3 max-[520px]:grid-cols-2">
                  {MCQ_OPTIONS.map((opt) => {
                    const isSelected = selectedOption === opt;
                    const isCorrect = revealed && correctOption === opt;
                    const isWrongPick = revealed && isSelected && correctOption !== opt;

                    let borderColor = "var(--color-line)";
                    let bg = "var(--color-paper)";
                    let color = "var(--color-ink)";

                    if (isCorrect) {
                      borderColor = "#15803d";
                      bg = "#15803d";
                      color = "#ffffff";
                    } else if (isWrongPick) {
                      borderColor = "var(--color-ember)";
                      bg = "var(--color-ember)";
                      color = "#ffffff";
                    } else if (isSelected) {
                      borderColor = "var(--color-cobalt)";
                      bg = "var(--color-tint)";
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={revealed || revealing}
                        onClick={() => void handleSelectMcq(opt)}
                        className="flex h-[58px] cursor-pointer items-center justify-center rounded-lg font-display text-xl font-semibold transition-colors hover:border-cobalt disabled:cursor-default"
                        style={{ border: `2px solid ${borderColor}`, background: bg, color }}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {markingSchemeError && <p className="mt-3 text-sm text-ember">{markingSchemeError}</p>}

                {!revealed ? (
                  <div className="mt-4 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void doNext()}
                      className="cursor-pointer rounded-lg border border-line bg-transparent px-4 py-2.5 font-body text-sm font-medium text-ink hover:border-graphite"
                    >
                      Skip this question
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-4">
                    <div
                      key={`${q._id}-${selectedOption}`}
                      className={selectedOption === correctOption ? "animate-score-full" : "animate-score-low"}
                    >
                      {selectedOption === correctOption ? (
                        <p className="font-display text-lg font-semibold" style={{ color: "#15803d" }}>
                          Correct — answer is {correctOption} ({q.marks}/{q.marks})
                        </p>
                      ) : (
                        <p className="font-display text-lg font-semibold text-ember">
                          Incorrect — you picked {selectedOption}, the right answer is {correctOption} (0/{q.marks}) · saved to Mistake Bank
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void doNext()}
                      disabled={submitting}
                      className="ml-auto cursor-pointer rounded-lg border-none bg-cobalt px-[26px] py-[14px] font-body text-base font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? "Saving…" : i + 1 >= total ? "Finish session" : "Next question"}
                    </button>
                  </div>
                )}
                {submitError && <p className="mt-2.5 text-[13px] text-ember">{submitError} — you can still continue.</p>}
              </div>
            ) : (
              !revealed && (
                <div className="flex flex-wrap items-center gap-3 pt-1.5">
                  <button
                    type="button"
                    onClick={() => void doReveal()}
                    disabled={revealing}
                    className="cursor-pointer rounded-lg border-none bg-cobalt px-[26px] py-[15px] font-body text-base font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {revealing ? "Loading…" : "Show marking scheme"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void doNext()}
                    className="cursor-pointer rounded-lg border border-line bg-transparent px-5 py-3.5 font-body text-[15px] font-medium text-ink hover:border-graphite"
                  >
                    Skip this question
                  </button>
                  <span className="text-[13px] text-graphite">Press Enter to reveal</span>
                  {markingSchemeError && <span className="text-[13px] text-ember">{markingSchemeError}</span>}
                </div>
              )
            )}
          </section>

          {!isMcq && revealed && markingScheme && (
            <section className="min-w-0 animate-rise-in overflow-hidden rounded-xl border border-line bg-surface shadow-sh3">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 pb-4 pt-5">
                <div className="flex flex-wrap items-baseline gap-3">
                  <h2 className="font-display text-[19px] font-semibold">Marking scheme</h2>
                  <span className="text-[13px] text-graphite [font-variant-numeric:tabular-nums]">
                    {q.code} Paper {q.paper ?? 1} V{q.variant} · {q.session} {q.year}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxId("scheme")}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-cobalt hover:text-cobalt"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                  </svg>
                  Full screen
                </button>
              </header>

              <div className="animate-line-in px-6 py-5 [animation-delay:60ms]">
                <div
                  className="relative flex aspect-[4/3] cursor-zoom-in items-center justify-center border border-line bg-paper"
                  onClick={() => setLightboxId("scheme")}
                >
                  <img src={markingScheme.url} alt="Marking scheme" className="h-full w-full object-contain" />
                </div>
              </div>

              <div className="animate-pad-in border-t border-line bg-paper px-6 pb-6 pt-5 [animation-delay:120ms]">
                <h3 className="mb-1 font-display text-[17px] font-semibold">Record score</h3>
                <p className="mb-3.5 text-sm text-graphite">
                  Marks awarded out of {q.marks}.
                </p>
                <div className="grid max-w-[520px] grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-2">
                  {pad.map((n) => {
                    const on = score === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setScore(n)}
                        className="h-[52px] cursor-pointer rounded font-display text-lg font-semibold transition-colors [font-variant-numeric:tabular-nums] hover:border-ember"
                        style={{
                          border: `1px solid ${on ? "var(--color-ember)" : "var(--color-line)"}`,
                          background: on ? "var(--color-ember)" : "var(--color-surface)",
                          color: on ? "var(--color-on-ember)" : "var(--color-ink)",
                        }}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>

                {score !== null && (
                  <div
                    key={`${q._id}-score-${score}`}
                    className={`mt-[22px] flex flex-wrap items-center gap-[18px] ${
                      frac === 1
                        ? "animate-score-full"
                        : frac < 0.4
                          ? "animate-score-low"
                          : "animate-total-in"
                    }`}
                  >
                    <div className="flex items-baseline gap-1.5 font-display [font-variant-numeric:tabular-nums]">
                      <span
                        className="text-[44px] font-semibold leading-none"
                        style={{ color: frac === 1 ? "#15803d" : "var(--color-ember)" }}
                      >
                        {score}
                      </span>
                      <span className="text-xl font-medium text-graphite">/ {q.marks}</span>
                    </div>
                    <span className="max-w-[260px] text-sm leading-[1.5] text-graphite">{scoreNote}</span>
                    <button
                      type="button"
                      onClick={() => void doNext()}
                      disabled={submitting}
                      className="ml-auto cursor-pointer rounded-lg border-none bg-cobalt px-[26px] py-[15px] font-body text-base font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? "Saving…" : i + 1 >= total ? "Finish session" : "Next question"}
                    </button>
                  </div>
                )}
                {submitError && <p className="mt-2.5 text-[13px] text-ember">{submitError} — you can still continue.</p>}
              </div>
            </section>
          )}
        </div>

        <div className="mt-[34px] flex flex-wrap gap-x-[22px] gap-y-2 border-t border-line pt-[18px]">
          {keys.map((k) => (
            <span key={k.key} className="flex items-center gap-[7px] text-[13px] text-graphite">
              <kbd className="min-w-5 rounded border border-b-2 border-line px-1.5 py-0.5 text-center font-display text-xs font-semibold text-ink">
                {k.key}
              </kbd>
              {k.choose}
            </span>
          ))}
        </div>
      </main>

      {lightboxId && (
        <ImageLightbox
          images={lightboxImages}
          activeId={lightboxId}
          subtitle={`${q.code} P${q.paper ?? 1}V${q.variant} · ${q.session} ${q.year} · Q${q.question_number}`}
          onSelectId={(id) => setLightboxId(id as "question" | "scheme")}
          onClose={() => setLightboxId(null)}
        />
      )}
    </div>
  );
}
