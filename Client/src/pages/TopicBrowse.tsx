import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPublicCatalogRequest, type PublicCatalogResponse } from "../lib/api";
import { useTheme } from "../context/ThemeContext";
import { SYLLABUS_SUBJECTS } from "../lib/syllabus";

export function TopicBrowse() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [activeCode, setActiveCode] = useState<number>(9709);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Cambridge A-Level Syllabus Topics & Past Paper Catalog — Questionbank";
    getPublicCatalogRequest()
      .then((data) => setCatalog(data))
      .catch(() => setCatalog({ totalQuestions: 0, topics: [], sampleQuestion: null }));
    return () => {
      document.title = prevTitle;
    };
  }, []);

  const subjects = SYLLABUS_SUBJECTS.map((subj) => {
    const liveSubj = catalog?.subjects?.find((s) => s.code === subj.code);
    const papers = subj.papers.map((p) => {
      const livePaper = liveSubj?.papers.find((lp) => lp.paper === p.paper);
      const topics = p.topics.map((t) => {
        const liveTopic =
          livePaper?.topics.find((lt) => lt.slug === t.value) ??
          catalog?.topics.find((lt) => lt.slug === t.value);
        return {
          slug: t.value,
          name: t.label,
          count: liveTopic?.count ?? 0,
          minYear: liveTopic?.minYear ?? null,
          maxYear: liveTopic?.maxYear ?? null,
        };
      });
      return {
        paper: p.paper,
        name: p.name,
        shortName: p.shortName,
        count: livePaper?.count ?? topics.reduce((a, t) => a + t.count, 0),
        topics,
      };
    });
    return {
      code: subj.code,
      name: subj.name,
      count: liveSubj?.count ?? papers.reduce((a, p) => a + p.count, 0),
      papers,
    };
  });

  const activeSubject = subjects.find((s) => s.code === activeCode) ?? subjects[0];
  const total = catalog?.totalQuestions ?? 0;

  return (
    <div className="bg-paper font-body text-ink">
      <header className="mx-auto flex max-w-[1360px] items-center gap-4.5 px-10 py-5 max-[600px]:px-[18px]">
        <Link to="/" className="flex items-center gap-2.5 text-ink hover:no-underline">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-ink font-display text-sm font-bold text-paper">Q</div>
          <span className="font-display text-[17px] font-semibold">Questionbank</span>
        </Link>
        <nav className="ml-6.5 flex gap-5.5 max-[600px]:hidden">
          <span className="text-[15px] font-semibold text-ink">Browse topics</span>
          <Link to="/#coverage" className="text-[15px] font-medium text-graphite hover:text-ink hover:no-underline">Coverage</Link>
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

      <main className="mx-auto max-w-[1360px] px-10 pb-[60px] pt-11 max-[600px]:px-[18px]">
        <div className="grid grid-cols-[minmax(0,1fr)_300px] items-end gap-14 border-b border-line pb-[30px] max-[900px]:grid-cols-1 max-[900px]:gap-[22px]">
          <div>
            <h1 className="mb-3.5 max-w-none font-display text-[40px] font-semibold leading-[1.1] tracking-[-0.4px] max-[900px]:text-[34px] max-[600px]:text-[28px]">
              Cambridge A-Level topical past-paper catalog
            </h1>
            <p className="max-w-[56ch] text-[17px] leading-[1.6] text-graphite">
              Browse reviewed past-paper questions by syllabus topic and paper component for {SYLLABUS_SUBJECTS.map((s) => `${s.name} (${s.code})`).join(", ")}. Live counts update as new papers pass human review.
            </p>
          </div>
          <div className="flex flex-col gap-3.5">
            <div>
              <div className="font-display text-[34px] font-semibold leading-none [font-variant-numeric:tabular-nums]">
                {catalog === null ? "…" : total.toLocaleString("en-GB")}
              </div>
              <div className="mt-1.5 text-sm text-graphite">reviewed questions across {subjects.length} subjects</div>
            </div>
            <Link to="/signup" className="rounded-lg bg-cobalt px-[22px] py-[15px] text-base font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press hover:no-underline">
              Create a free account
            </Link>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap gap-2">
          {subjects.map((s) => {
            const on = s.code === activeSubject.code;
            return (
              <button
                key={s.code}
                type="button"
                onClick={() => setActiveCode(s.code)}
                className="cursor-pointer rounded-lg px-4 py-2.5 font-body text-sm transition-colors hover:border-graphite"
                style={{
                  border: `1px solid ${on ? "var(--color-ink)" : "var(--color-line)"}`,
                  background: on ? "var(--color-ink)" : "var(--color-surface)",
                  color: on ? "var(--color-paper)" : "var(--color-ink)",
                  fontWeight: on ? 600 : 500,
                }}
              >
                {s.name} {s.code}{" "}
                <span className="ml-1.5 opacity-70 [font-variant-numeric:tabular-nums]">
                  ({catalog === null ? "…" : s.count})
                </span>
              </button>
            );
          })}
        </div>

        {activeSubject.papers.map((paper) => (
          <section key={paper.paper} className="mb-11 mt-[30px]">
            <div className="mb-3.5 flex flex-wrap items-baseline gap-x-4.5 gap-y-2.5">
              <h2 className="font-display text-[23px] font-semibold">{paper.name}</h2>
              <span className="text-[15px] text-graphite">{activeSubject.name} {activeSubject.code}</span>
              <span className="ml-auto text-[15px] text-graphite [font-variant-numeric:tabular-nums]">
                {catalog === null ? "…" : `${paper.count} questions`}
              </span>
            </div>
            <div className="border-t-2 border-ink">
              <div className="grid grid-cols-[minmax(0,1fr)_148px_86px_104px] gap-4 border-b border-line py-2.5 max-[600px]:hidden">
                <span className="text-xs font-semibold text-graphite">Syllabus topic</span>
                <span className="text-xs font-semibold text-graphite">Sessions covered</span>
                <span className="text-right text-xs font-semibold text-graphite">Questions</span>
                <span />
              </div>
              {paper.topics.map((t) => (
                <div key={t.slug} className="grid grid-cols-[minmax(0,1fr)_148px_86px_104px] items-center gap-4 border-b border-line py-3.5">
                  <Link to="/signup" className="min-w-0 text-base font-medium text-ink hover:text-cobalt">{t.name}</Link>
                  <span className="text-sm text-graphite [font-variant-numeric:tabular-nums]">
                    {t.minYear && t.maxYear ? `${t.minYear} to ${t.maxYear}` : "—"}
                  </span>
                  <span className="text-right font-display text-base font-semibold [font-variant-numeric:tabular-nums]">
                    {catalog === null ? "…" : t.count}
                  </span>
                  <Link to="/signup" className="justify-self-end rounded-lg border border-line px-3.5 py-2 text-sm font-medium text-ink hover:border-graphite hover:no-underline">
                    Practise
                  </Link>
                </div>
              ))}
            </div>
          </section>
        ))}

        <section className="border-t border-line pb-1.5 pt-[30px]">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h2 className="mb-2.5 max-w-[30ch] font-display text-[26px] font-semibold">
                {total > 0 ? `${total.toLocaleString("en-GB")} reviewed questions available` : "Create an account to start practising"}
              </h2>
              <p className="max-w-[50ch] text-base leading-[1.6] text-graphite">
                Catalog browsing is public. An account is required to attempt questions and store attempt history.
              </p>
            </div>
            <Link to="/signup" className="rounded-lg bg-cobalt px-6.5 py-4 text-[17px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press hover:no-underline">
              Create account
            </Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1360px] flex-wrap items-baseline gap-x-6.5 gap-y-3 border-t border-line px-10 py-[34px] max-[600px]:px-[18px]">
        <span className="text-sm text-graphite">Questionbank</span>
        <Link to="/" className="text-sm text-graphite hover:text-ink">Home</Link>
        <Link to="/login" className="text-sm text-graphite hover:text-ink">Log in</Link>
        <span className="ml-auto max-w-[56ch] text-[13px] leading-[1.5] text-graphite">
          Past-paper questions and marking schemes are the copyright of Cambridge Assessment International Education.
          Questionbank is not affiliated with or endorsed by Cambridge.
        </span>
      </footer>
    </div>
  );
}
