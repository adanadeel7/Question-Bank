import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPublicCatalogRequest, type PublicCatalogResponse } from "../lib/api";
import { useTheme } from "../context/ThemeContext";
import { SYLLABUS_SUBJECTS, getPaper, topicLabel } from "../lib/syllabus";

const STEPS = [
  {
    n: "01",
    title: "Pick a topic",
    body: "Choose a syllabus topic and, if you want, narrow it by year, session or paper variant. You see how many questions match before you commit.",
  },
  {
    n: "02",
    title: "Attempt it on paper",
    body: "One question fills the screen with its marks and topic tags. Nothing else moves. You work it out on paper the way you will in the exam.",
  },
  {
    n: "03",
    title: "Mark yourself honestly",
    body: "Reveal the official marking scheme next to your question and enter what you scored. That number decides which topics come back tomorrow.",
  },
];

export function Landing() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  useEffect(() => {
    getPublicCatalogRequest()
      .then((data) => setCatalog(data))
      .catch(() => setCatalog({ totalQuestions: 0, topics: [], sampleQuestion: null }));
  }, []);

  const mathP1 = getPaper(9709, 1);
  const topicRows = mathP1.topics.map((t) => {
    const match = catalog?.topics.find((c) => c.slug === t.value);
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
  const allMinYears = topicRows.map((t) => t.minYear).filter((y): y is number => y !== null);
  const allMaxYears = topicRows.map((t) => t.maxYear).filter((y): y is number => y !== null);
  const yearRange =
    allMinYears.length && allMaxYears.length
      ? `${Math.min(...allMinYears)}–${Math.max(...allMaxYears)}`
      : "—";

  const coverage = SYLLABUS_SUBJECTS.map((subj) => {
    const liveSubj = catalog?.subjects?.find((s) => s.code === subj.code);
    const count = liveSubj?.count ?? 0;
    const years =
      liveSubj?.minYear && liveSubj?.maxYear ? `${liveSubj.minYear}–${liveSubj.maxYear}` : "—";
    return {
      subject: `${subj.name} ${subj.code}`,
      papers: subj.papers.map((p) => `P${p.paper}`).join(", "),
      years,
      count: count > 0 ? count : ("Ready for papers" as const),
      live: count > 0,
    };
  });

  const liveSubjectsCount = coverage.filter((c) => c.live).length;

  const pad = sample ? Array.from({ length: sample.marks + 1 }, (_, n) => n) : [];

  return (
    <div className="bg-paper font-body text-ink">
      <header className="mx-auto flex max-w-[1360px] items-center gap-4.5 px-10 py-5 max-[600px]:px-[18px]">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-ink font-display text-sm font-bold text-paper">Q</div>
          <span className="font-display text-[17px] font-semibold">Questionbank</span>
        </div>
        <nav className="ml-6.5 flex gap-5.5 max-[600px]:hidden">
          <a href="#topics" className="text-[15px] font-medium text-graphite hover:text-ink hover:no-underline">Browse topics</a>
          <a href="#coverage" className="text-[15px] font-medium text-graphite hover:text-ink hover:no-underline">Coverage</a>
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
          <Link to="/login" className="rounded-lg px-3.5 py-2.5 text-[15px] font-medium text-ink hover:bg-tint hover:no-underline">Log in</Link>
          <Link to="/signup" className="rounded-lg border border-line px-4 py-2.5 text-[15px] font-semibold text-ink hover:border-graphite hover:no-underline">Create an account</Link>
        </div>
      </header>
      <div className="border-t border-line" />

      <main>
        <section className="mx-auto grid max-w-[1360px] grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-14 px-10 pb-[62px] pt-[54px] max-[980px]:grid-cols-1 max-[980px]:gap-[38px] max-[600px]:px-[18px]">
          <div>
            <h1 className="mb-[18px] font-display text-[44px] font-semibold leading-[1.08] tracking-[-0.5px] max-[980px]:text-[36px] max-[600px]:text-[29px]">
              Practise A-Level maths by topic, not by paper.
            </h1>
            <p className="mb-[26px] max-w-[44ch] text-lg leading-[1.6] text-graphite">
              Pick a syllabus topic, get real past-paper questions on it, attempt them on paper, then check yourself against the official marking scheme.
            </p>
            <div className="mb-[30px] flex flex-wrap items-center gap-3.5">
              <Link to="/signup" className="rounded-lg bg-cobalt px-7 py-4 text-[17px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press hover:no-underline">
                Start practising
              </Link>
              <span className="text-[15px] text-graphite">Free. No card, no trial.</span>
            </div>
            <div className="flex flex-wrap gap-x-10 gap-y-6.5 border-t border-line pt-6">
              {[
                {
                  value: catalog === null ? "…" : bankTotal.toLocaleString("en-GB"),
                  label: "reviewed questions, marking schemes attached",
                },
                {
                  value: `${SYLLABUS_SUBJECTS.length} subjects`,
                  label: `${liveSubjectsCount || 1} live now, 10 components ready`,
                },
                { value: yearRange, label: "sessions and variants covered" },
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
                      { label: "Paper", value: `${sample.code} Variant ${sample.variant}` },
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
                  {revealed && sample.marking_scheme?.url && (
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
                    {!revealed ? (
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
                    Once an admin marks questions as reviewed in the bank, a live past-paper sample appears here automatically.
                  </p>
                </div>
              )}
            </div>
            <p className="mt-3 px-0.5 text-[13px] text-graphite">
              {score !== null && sample
                ? `You scored ${score} of ${sample.marks}. In the app that updates your ${topicLabel(sample.topic).toLowerCase()} mastery and shapes tomorrow's drill.`
                : "This is a live question from the bank. Create a free account to track your mastery across every topic."}
            </p>
          </div>
        </section>

        <section id="coverage" className="mx-auto max-w-[1360px] border-t border-line px-10 py-[50px] max-[600px]:px-[18px]">
          <h2 className="mb-1 font-display text-[26px] font-semibold">What's in the bank</h2>
          <p className="mb-[22px] text-base text-graphite">Every question is a crop from a real past paper, tagged to a syllabus topic, with its marking scheme attached.</p>
          <div className="border-t border-line">
            <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_92px_96px] gap-4 border-b border-line py-2.5 max-[600px]:hidden">
              {["Subject", "Papers", "Years", "Questions"].map((h, i) => (
                <span key={h} className="text-xs font-semibold text-graphite" style={{ textAlign: i === 3 ? "right" : "left" }}>{h}</span>
              ))}
            </div>
            {coverage.map((c) => (
              <div key={c.subject} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_92px_96px] items-baseline gap-4 border-b border-line py-3.5">
                <span className="text-[15px] font-medium">{c.subject}</span>
                <span className="text-[15px] text-graphite">{c.papers}</span>
                <span className="text-[15px] text-graphite [font-variant-numeric:tabular-nums]">{c.years}</span>
                <span className="text-right font-display text-base font-semibold [font-variant-numeric:tabular-nums]" style={{ color: c.live ? "var(--color-ink)" : "var(--color-graphite)" }}>
                  {c.live ? (typeof c.count === "number" ? c.count.toLocaleString("en-GB") : c.count) : c.count}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3.5 text-sm text-graphite">Counts update automatically as questions clear admin review.</p>
        </section>

        <section id="topics" className="mx-auto max-w-[1360px] border-t border-line px-10 py-[50px] max-[600px]:px-[18px]">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="mb-1 font-display text-[26px] font-semibold">9709 Paper 1 topics</h2>
              <p className="text-base text-graphite">Browse the whole syllabus before you make an account.</p>
            </div>
            <Link to="/browse" className="text-[15px] font-medium">See all subjects and topics</Link>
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
          <h2 className="mb-6 font-display text-[26px] font-semibold">How a session works</h2>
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

        <section className="mx-auto max-w-[1360px] border-t border-line px-10 pb-[66px] pt-[52px] max-[600px]:px-[18px]">
          <div className="flex flex-wrap items-end justify-between gap-6.5">
            <div>
              <h2 className="mb-2.5 max-w-[26ch] font-display text-[30px] font-semibold">Start with the topic you've been avoiding.</h2>
              <p className="max-w-[46ch] text-base text-graphite">Two questions tonight is enough to tell you where you stand.</p>
            </div>
            <Link to="/signup" className="rounded-lg bg-cobalt px-7 py-4 text-[17px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press hover:no-underline">
              Start practising
            </Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1360px] flex-wrap items-baseline gap-x-6.5 gap-y-3 border-t border-line px-10 py-[34px] max-[600px]:px-[18px]">
        <span className="text-sm text-graphite">Questionbank</span>
        <Link to="/browse" className="text-sm text-graphite hover:text-ink">Browse topics</Link>
        <Link to="/login" className="text-sm text-graphite hover:text-ink">Log in</Link>
        <span className="ml-auto max-w-[56ch] text-[13px] leading-[1.5] text-graphite">
          Past-paper questions and marking schemes are the copyright of Cambridge Assessment International Education.
          Questionbank is not affiliated with or endorsed by Cambridge.
        </span>
      </footer>
    </div>
  );
}
