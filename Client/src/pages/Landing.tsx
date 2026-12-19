import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPublicCatalogRequest, type McqOption, type PublicCatalogResponse } from "../lib/api";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { SYLLABUS_SUBJECTS, getPaper, getSubject, topicLabel } from "../lib/syllabus";

const STEPS = [
  {
    n: "01",
    title: "Filter by topic, paper, or keyword",
    body: "Choose your Cambridge subject, paper component, syllabus topic, exam series, year range, variant, or difficulty band. Search inside question text or print a clean worksheet for offline paper practice.",
  },
  {
    n: "02",
    title: "Solve real past-paper questions",
    body: "Work through human-reviewed structured, essay, and Paper 1 MCQ crops with full-screen zoom, mark counts, bookmarks, and keyboard shortcuts that stay out of your way.",
  },
  {
    n: "03",
    title: "Mark, track pace, and redo mistakes",
    body: "Check official Cambridge marking schemes or instant MCQ keys, log your marks and minutes per mark, and drill any question you scored under 70% on with one click.",
  },
];

const QA_ITEMS = [
  {
    q: "Which Cambridge International AS & A-Level subjects are covered?",
    a: "Questionbank indexes five Cambridge A-Level syllabuses: Mathematics (9709), Physics (9702), Chemistry (9701), Computer Science (9618), and Business (9609). Coverage spans AS and A-Level components from recent 2016–2026 exam series, with new papers added continuously as crops pass review.",
  },
  {
    q: "How does topical past-paper revision improve A-Level exam scores?",
    a: "Practising by syllabus topic lets you drill one weak area at a time instead of hunting through full exam booklets. Combined with mistake redo drills and minutes-per-mark pace tracking, you quickly close topic gaps and build exam-day speed before sitting full timed papers.",
  },
  {
    q: "Are official Cambridge marking schemes and Paper 1 MCQs included?",
    a: "Yes. Every structured and essay question is paired with its matching official Cambridge marking scheme crop so you can self-mark method and accuracy marks. Paper 1 multiple-choice questions for Physics (9702) and Chemistry (9701) grade automatically against the official answer key.",
  },
  {
    q: "Is Questionbank completely free for students?",
    a: "Yes. Core topical practice, official marking schemes, mistake redo drills, bookmarks, exam-pace tracking, and printable worksheets are 100% free with no subscription or credit card required. Every question crop is human-reviewed against official exam papers before publishing.",
  },
];

const MCQ_OPTIONS: McqOption[] = ["A", "B", "C", "D"];

export function Landing() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [selectedCode, setSelectedCode] = useState<number>(SYLLABUS_SUBJECTS[0].code);
  const [selectedPaper, setSelectedPaper] = useState<number>(SYLLABUS_SUBJECTS[0].papers[0].paper);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [mcqChoice, setMcqChoice] = useState<McqOption | null>(null);

  useEffect(() => {
    getPublicCatalogRequest()
      .then((data) => setCatalog(data))
      .catch(() => setCatalog({ totalQuestions: 0, topics: [], sampleQuestion: null }));
  }, []);

  const currentSubject = getSubject(selectedCode);
  const currentPaper = getPaper(selectedCode, selectedPaper);

  function handleSelectSubject(code: number) {
    const subj = getSubject(code);
    setSelectedCode(code);
    const liveSubj = catalog?.subjects?.find((s) => s.code === code);
    const firstWithQuestions = liveSubj?.papers.find((p) => p.count > 0)?.paper;
    setSelectedPaper(firstWithQuestions ?? subj.papers[0].paper);
  }

  const livePaper = catalog?.subjects
    ?.find((s) => s.code === selectedCode)
    ?.papers.find((p) => p.paper === selectedPaper);

  const topicRows = currentPaper.topics.map((t) => {
    const match =
      livePaper?.topics.find((c) => c.slug === t.value) ??
      (selectedCode === 9709 && selectedPaper === 1
        ? catalog?.topics.find((c) => c.slug === t.value)
        : undefined);
    return {
      slug: t.value,
      name: t.label,
      count: match?.count ?? 0,
      minYear: match?.minYear ?? null,
      maxYear: match?.maxYear ?? null,
    };
  });

  const bankTotal = catalog?.totalQuestions ?? 0;
  const sample = catalog?.sampleQuestion ?? null;
  const isMcqSample = sample?.questionType === "mcq";

  const allSubjectMinYears = (catalog?.subjects ?? [])
    .map((s) => s.minYear)
    .filter((y): y is number => y !== null);
  const allSubjectMaxYears = (catalog?.subjects ?? [])
    .map((s) => s.maxYear)
    .filter((y): y is number => y !== null);
  const fallbackMinYears = topicRows.map((t) => t.minYear).filter((y): y is number => y !== null);
  const fallbackMaxYears = topicRows.map((t) => t.maxYear).filter((y): y is number => y !== null);

  const minYears = allSubjectMinYears.length ? allSubjectMinYears : fallbackMinYears;
  const maxYears = allSubjectMaxYears.length ? allSubjectMaxYears : fallbackMaxYears;
  const yearRange =
    minYears.length && maxYears.length
      ? `${Math.min(...minYears)}–${Math.max(...maxYears)}`
      : "—";

  const coverage = SYLLABUS_SUBJECTS.map((subj) => {
    const liveSubj = catalog?.subjects?.find((s) => s.code === subj.code);
    const count = liveSubj?.count ?? 0;
    const years =
      liveSubj?.minYear && liveSubj?.maxYear ? `${liveSubj.minYear}–${liveSubj.maxYear}` : "—";
    return {
      code: subj.code,
      subject: `${subj.name} ${subj.code}`,
      papers: subj.papers.map((p) => `P${p.paper}`).join(", "),
      years,
      count: count > 0 ? count : ("In review" as const),
      live: count > 0,
    };
  });

  const liveSubjectsCount = coverage.filter((c) => c.live).length;
  const totalPapersCount = SYLLABUS_SUBJECTS.reduce((a, s) => a + s.papers.length, 0);
  const pad = sample ? Array.from({ length: sample.marks + 1 }, (_, n) => n) : [];

  return (
    <div className="bg-paper font-body text-ink">
      <header className="mx-auto flex max-w-[1360px] items-center gap-4.5 px-10 py-5 max-[600px]:px-[18px]">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-ink font-display text-sm font-bold text-paper">Q</div>
          <span className="font-display text-[17px] font-semibold">Questionbank</span>
        </div>
        <nav className="ml-6.5 flex gap-5.5 max-[600px]:hidden">
          <a href="#coverage" className="text-[15px] font-medium text-graphite hover:text-ink hover:no-underline">Coverage</a>
          <a href="#topics" className="text-[15px] font-medium text-graphite hover:text-ink hover:no-underline">Browse topics</a>
          <Link to="/browse" className="text-[15px] font-medium text-graphite hover:text-ink hover:no-underline">Full catalog</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            title={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="cursor-pointer rounded-lg border border-line bg-transparent px-3 py-2 text-sm font-medium text-graphite transition-colors hover:border-graphite hover:text-ink"
          >
            {resolvedTheme === "dark" ? "Light" : "Dark"}
          </button>
          {user ? (
            <>
              {user.role === "admin" && (
                <Link to="/admin" className="rounded-lg px-3.5 py-2.5 text-[15px] font-medium text-graphite hover:bg-tint hover:text-ink hover:no-underline">
                  Admin
                </Link>
              )}
              <Link to="/dashboard" className="rounded-lg border border-line px-4 py-2.5 text-[15px] font-semibold text-ink hover:border-graphite hover:no-underline">
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3.5 py-2.5 text-[15px] font-medium text-ink hover:bg-tint hover:no-underline">Log in</Link>
              <Link to="/signup" className="rounded-lg border border-line px-4 py-2.5 text-[15px] font-semibold text-ink hover:border-graphite hover:no-underline">Create an account</Link>
            </>
          )}
        </div>
      </header>
      <div className="border-t border-line" />

      <main>
        <section className="mx-auto grid max-w-[1360px] grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-14 px-10 pb-[62px] pt-[54px] max-[980px]:grid-cols-1 max-[980px]:gap-[38px] max-[600px]:px-[18px]">
          <div>
            <h1 className="mb-[18px] font-display text-[44px] font-semibold leading-[1.08] tracking-[-0.5px] max-[980px]:text-[36px] max-[600px]:text-[29px]">
              Free Cambridge A-Level topical past papers.
            </h1>
            <p className="mb-[26px] max-w-[46ch] text-lg leading-[1.6] text-graphite">
              Practise real past-paper questions by syllabus topic across Mathematics (9709), Physics (9702), Chemistry (9701), Computer Science (9618), and Business (9609) — with official marking schemes, mistake redo drills, and exam-pace tracking.
            </p>
            <div className="mb-[30px] flex flex-wrap items-center gap-3.5">
              <Link to={user ? "/dashboard" : "/signup"} className="rounded-lg bg-cobalt px-7 py-4 text-[17px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press hover:no-underline">
                {user ? "Open dashboard" : "Start practising"}
              </Link>
              <span className="text-[15px] text-graphite">Free access. No subscription required.</span>
            </div>
            <div className="flex flex-wrap gap-x-10 gap-y-6.5 border-t border-line pt-6">
              {[
                {
                  value: catalog === null ? "…" : bankTotal.toLocaleString("en-GB"),
                  label: "reviewed questions with marking schemes",
                },
                {
                  value: `${SYLLABUS_SUBJECTS.length} subjects`,
                  label: `${liveSubjectsCount || 1} live · ${totalPapersCount} paper components`,
                },
                { value: yearRange, label: "exam series and variants" },
              ].map((s) => (
                <div key={s.label}>
                  <div className="font-display text-[28px] font-semibold leading-none [font-variant-numeric:tabular-nums]">{s.value}</div>
                  <div className="mt-1.5 text-sm text-graphite">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sh2">
              {sample ? (
                <div className="flex min-w-0 flex-col">
                  <div className="flex flex-wrap gap-x-4.5 gap-y-1.5 border-b border-line p-4">
                    {[
                      { label: "Paper", value: `${sample.subject} ${sample.code} · P${sample.paper ?? 1}V${sample.variant}` },
                      { label: "Session", value: `${sample.session} ${sample.year}` },
                      { label: "Question", value: `Q${sample.question_number}` },
                      { label: "Topic", value: topicLabel(sample.topic) },
                      { label: "Marks", value: sample.marks },
                    ].map((m) => (
                      <div key={m.label} className="flex items-baseline gap-1.5">
                        <span className="text-xs text-graphite">{m.label}</span>
                        <span className="font-display text-[13px] font-semibold [font-variant-numeric:tabular-nums]">{m.value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="paper-sheet border-b border-line p-4">
                    <img
                      src={sample.content.url}
                      alt={`Sample ${topicLabel(sample.topic)} question`}
                      className="mx-auto max-h-[340px] w-full object-contain"
                    />
                  </div>
                  {revealed && !isMcqSample && sample.marking_scheme?.url && (
                    <div className="paper-sheet border-b border-line p-4">
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5b6a80]">
                        Official marking scheme
                      </div>
                      <img
                        src={sample.marking_scheme.url}
                        alt="Official marking scheme"
                        className="mx-auto max-h-[260px] w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2.5 p-3.5">
                    {isMcqSample ? (
                      <div className="flex w-full flex-wrap items-center gap-3">
                        <span className="text-sm font-medium">Pick your answer:</span>
                        <div className="flex gap-1.5">
                          {MCQ_OPTIONS.map((opt) => {
                            const picked = mcqChoice === opt;
                            const correct = revealed && sample.correctOption === opt;
                            const wrong = revealed && picked && sample.correctOption !== opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  setMcqChoice(opt);
                                  setRevealed(true);
                                  setScore(opt === sample.correctOption ? 1 : 0);
                                }}
                                className="h-[38px] w-[38px] cursor-pointer rounded font-display text-[15px] font-semibold"
                                style={{
                                  border: `1px solid ${correct ? "var(--color-cobalt)" : wrong ? "var(--color-ember)" : "var(--color-line)"}`,
                                  background: correct ? "var(--color-cobalt)" : wrong ? "var(--color-ember)" : "var(--color-surface)",
                                  color: correct || wrong ? "var(--color-cobalt-ink)" : "var(--color-ink)",
                                }}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {revealed && (
                          <button type="button" onClick={() => { setRevealed(false); setMcqChoice(null); setScore(null); }} className="ml-auto cursor-pointer border-none bg-transparent py-1.5 font-body text-[13px] font-medium text-graphite hover:text-ink hover:underline">
                            Reset
                          </button>
                        )}
                      </div>
                    ) : !revealed ? (
                      <button type="button" onClick={() => setRevealed(true)} className="cursor-pointer rounded-lg border-none bg-cobalt px-5 py-3 font-body text-[15px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press">
                        Show marking scheme
                      </button>
                    ) : (
                      <div className="flex w-full flex-wrap items-center gap-3">
                        <span className="text-sm font-medium">How many marks did you get?</span>
                        <div className="flex flex-wrap gap-1.5">
                          {pad.map((n) => {
                            const on = score === n;
                            return (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setScore(n)}
                                className="h-[38px] w-[38px] cursor-pointer rounded font-display text-[15px] font-semibold [font-variant-numeric:tabular-nums]"
                                style={{ border: `1px solid ${on ? "var(--color-ember)" : "var(--color-line)"}`, background: on ? "var(--color-ember)" : "var(--color-surface)", color: on ? "var(--color-cobalt-ink)" : "var(--color-ink)" }}
                              >
                                {n}
                              </button>
                            );
                          })}
                        </div>
                        <button type="button" onClick={() => { setRevealed(false); setScore(null); }} className="ml-auto cursor-pointer border-none bg-transparent py-1.5 font-body text-[13px] font-medium text-graphite hover:text-ink hover:underline">
                          Reset
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex aspect-[16/10] flex-col items-center justify-center p-8 text-center">
                  <p className="font-display text-lg font-semibold text-ink">
                    {catalog === null ? "Loading live sample question…" : "No reviewed questions published yet."}
                  </p>
                  <p className="mt-2 max-w-[38ch] text-sm text-graphite">
                    Sample questions appear automatically once reviewed questions are published.
                  </p>
                </div>
              )}
            </div>
            <p className="mt-3 px-0.5 text-[13px] text-graphite">
              {score !== null && sample
                ? `Recorded ${score}/${sample.marks} for ${topicLabel(sample.topic)}. Signed-in accounts persist attempt history and topic mastery.`
                : "Live sample from the question bank. Sign in to record attempts and track topic mastery."}
            </p>
          </div>
        </section>

        <section id="coverage" className="mx-auto max-w-[1360px] border-t border-line px-10 py-[50px] max-[600px]:px-[18px]">
          <h2 className="mb-1 font-display text-[26px] font-semibold">Bank coverage</h2>
          <p className="mb-[22px] text-base text-graphite">Official past-paper questions cropped by question number, mapped to syllabus topics, and paired with marking schemes.</p>
          <div className="border-t border-line">
            <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_92px_96px] gap-4 border-b border-line py-2.5 max-[600px]:hidden">
              {["Subject", "Papers", "Years", "Questions"].map((h, i) => (
                <span key={h} className="text-xs font-semibold text-graphite" style={{ textAlign: i === 3 ? "right" : "left" }}>{h}</span>
              ))}
            </div>
            {coverage.map((c) => (
              <a
                key={c.code}
                href="#topics"
                onClick={() => handleSelectSubject(c.code)}
                className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_92px_96px] items-baseline gap-4 border-b border-line py-3.5 transition-colors hover:bg-tint hover:no-underline max-[600px]:grid-cols-[minmax(0,1fr)_auto]"
              >
                <span className="text-[15px] font-medium text-ink">{c.subject}</span>
                <span className="text-[15px] text-graphite max-[600px]:hidden">{c.papers}</span>
                <span className="text-[15px] text-graphite [font-variant-numeric:tabular-nums] max-[600px]:hidden">{c.years}</span>
                <span className="text-right font-display text-base font-semibold [font-variant-numeric:tabular-nums]" style={{ color: c.live ? "var(--color-ink)" : "var(--color-graphite)" }}>
                  {typeof c.count === "number" ? c.count.toLocaleString("en-GB") : c.count}
                </span>
              </a>
            ))}
          </div>
          <p className="mt-3.5 text-sm text-graphite">Select any subject to inspect its syllabus topics below. Counts update as questions clear review.</p>
        </section>

        <section id="topics" className="mx-auto max-w-[1360px] border-t border-line px-10 py-[50px] max-[600px]:px-[18px]">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="mb-1 font-display text-[26px] font-semibold">
                {currentSubject.name} {currentSubject.code} — {currentPaper.shortName}
              </h2>
              <p className="text-base text-graphite">Inspect syllabus coverage without signing in.</p>
            </div>
            <Link to="/browse" className="text-[15px] font-medium">Open full catalog</Link>
          </div>

          {/* Subject tabs */}
          <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2 border-b border-line">
            {SYLLABUS_SUBJECTS.map((subj) => {
              const active = subj.code === selectedCode;
              return (
                <button
                  key={subj.code}
                  type="button"
                  onClick={() => handleSelectSubject(subj.code)}
                  className="cursor-pointer border-0 border-b-2 bg-transparent pb-2.5 text-[14px] font-medium transition-colors"
                  style={{
                    borderBottomColor: active ? "var(--color-ink)" : "transparent",
                    color: active ? "var(--color-ink)" : "var(--color-graphite)",
                  }}
                >
                  {subj.name} {subj.code}
                </button>
              );
            })}
          </div>

          {/* Paper switcher */}
          <div className="mb-4 flex flex-wrap gap-2">
            {currentSubject.papers.map((p) => {
              const active = p.paper === selectedPaper;
              return (
                <button
                  key={p.paper}
                  type="button"
                  onClick={() => setSelectedPaper(p.paper)}
                  className="cursor-pointer rounded border px-3 py-1.5 text-[13px] font-medium transition-colors"
                  style={{
                    borderColor: active ? "var(--color-ink)" : "var(--color-line)",
                    color: active ? "var(--color-ink)" : "var(--color-graphite)",
                    background: active ? "var(--color-tint)" : "transparent",
                  }}
                >
                  {p.name}
                </button>
              );
            })}
          </div>

          <div className="border-t border-line">
            {topicRows.map((t) => (
              <Link key={t.slug} to="/browse" className="grid grid-cols-[minmax(0,1fr)_132px_74px] items-center gap-4 border-b border-line py-3.5 transition-colors hover:bg-tint hover:no-underline">
                <span className="text-[15px] font-medium text-ink">{t.name}</span>
                <span className="text-sm text-graphite [font-variant-numeric:tabular-nums]">
                  {t.minYear && t.maxYear ? `${t.minYear}–${t.maxYear}` : "—"}
                </span>
                <span className="text-right font-display text-base font-semibold text-ink [font-variant-numeric:tabular-nums]">
                  {catalog === null ? "…" : t.count}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1360px] border-t border-line px-10 py-[50px] max-[600px]:px-[18px]">
          <h2 className="mb-6 font-display text-[26px] font-semibold">How topical past-paper practice works</h2>
          <div className="grid grid-cols-3 gap-[34px] max-[980px]:grid-cols-1">
            {STEPS.map((s) => (
              <div key={s.n} className="border-t-2 border-ink pt-3.5">
                <div className="mb-1.5 font-display text-[15px] font-semibold text-graphite [font-variant-numeric:tabular-nums]">{s.n}</div>
                <h3 className="mb-2 font-display text-[19px] font-semibold">{s.title}</h3>
                <p className="text-[15px] leading-[1.6] text-graphite">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1360px] border-t border-line px-10 py-[50px] max-[600px]:px-[18px]">
          <h2 className="mb-6 font-display text-[26px] font-semibold">Common questions about A-Level topical practice</h2>
          <div className="grid grid-cols-2 gap-x-12 gap-y-7 max-[820px]:grid-cols-1">
            {QA_ITEMS.map((item) => (
              <div key={item.q} className="border-t border-line pt-4">
                <h3 className="mb-2 font-display text-[17px] font-semibold leading-snug text-ink">
                  {item.q}
                </h3>
                <p className="text-[15px] leading-[1.6] text-graphite">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1360px] border-t border-line px-10 pb-[66px] pt-[52px] max-[600px]:px-[18px]">
          <div className="flex flex-wrap items-end justify-between gap-6.5">
            <div>
              <h2 className="mb-2.5 max-w-[28ch] font-display text-[30px] font-semibold">
                {user ? "Ready to pick up where you left off?" : "Start revising by topic for free."}
              </h2>
              <p className="max-w-[50ch] text-base text-graphite">
                Create a free student account to save attempt history, drill your mistakes, bookmark tricky questions, and track mastery across every Cambridge paper.
              </p>
            </div>
            <Link to={user ? "/dashboard" : "/signup"} className="rounded-lg bg-cobalt px-7 py-4 text-[17px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press hover:no-underline">
              {user ? "Go to dashboard" : "Create free account"}
            </Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1360px] flex-wrap items-baseline gap-x-6.5 gap-y-3 border-t border-line px-10 py-[34px] max-[600px]:px-[18px]">
        <span className="text-sm text-graphite">Questionbank</span>
        <Link to="/browse" className="text-sm text-graphite hover:text-ink">Browse topics</Link>
        <Link to={user ? "/dashboard" : "/login"} className="text-sm text-graphite hover:text-ink">
          {user ? "Dashboard" : "Log in"}
        </Link>
        <span className="ml-auto max-w-[64ch] text-[13px] leading-[1.5] text-graphite">
          Every cropped question and syllabus tag is human-reviewed before publishing. Past-paper questions and marking schemes are the copyright of Cambridge Assessment International Education. Questionbank is not affiliated with or endorsed by Cambridge.
        </span>
      </footer>
    </div>
  );
}
