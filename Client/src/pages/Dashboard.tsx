import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { NavRail } from "../components/NavRail";
import { useAuth } from "../context/AuthContext";
import { useTopicStats, type TopicRow } from "../hooks/useTopicStats";
import { getMistakeQuestionsRequest, type ApiQuestion } from "../lib/api";
import { buildDrillQuestions } from "../lib/drill";
import { SYLLABUS_SUBJECTS, getAccessibleSubjects, getPaper, getSubject } from "../lib/syllabus";

const DRILL_LENGTH = 8;

export function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const accessibleSubjects = useMemo(() => getAccessibleSubjects(user), [user]);
  const defaultSubjectCode = accessibleSubjects[0].code;

  const [subjectCode, setSubjectCode] = useState<number>(defaultSubjectCode);
  const [paperNum, setPaperNum] = useState<number>(() => getSubject(defaultSubjectCode).papers[0].paper);
  const { rows, catalog, loading, error } = useTopicStats(subjectCode, paperNum);
  const [startingDrill, setStartingDrill] = useState(false);
  const [mistakes, setMistakes] = useState<ApiQuestion[]>([]);

  useEffect(() => {
    let cancelled = false;
    getMistakeQuestionsRequest({ code: subjectCode, paper: paperNum, limit: 15 })
      .then((res) => {
        if (!cancelled) setMistakes(res.questions);
      })
      .catch(() => {
        if (!cancelled) setMistakes([]);
      });
    return () => {
      cancelled = true;
    };
  }, [subjectCode, paperNum]);

  const currentSubject = getSubject(subjectCode);
  const currentPaper = getPaper(subjectCode, paperNum);

  function handleSubjectChange(nextCode: number) {
    const subj = getSubject(nextCode);
    setSubjectCode(nextCode);
    const catalogSubj = catalog?.subjects?.find((s) => s.code === nextCode);
    const firstWithQuestions = catalogSubj?.papers.find((p) => p.count > 0)?.paper;
    setPaperNum(firstWithQuestions ?? subj.papers[0].paper);
  }

  async function startDrill(topicValues: string[], limit = DRILL_LENGTH) {
    setStartingDrill(true);
    try {
      const questions = await buildDrillQuestions(topicValues, limit, {
        code: subjectCode,
        paper: paperNum,
      });
      if (questions.length === 0) {
        navigate("/topics");
        return;
      }
      navigate("/practice", { state: { questions } });
    } catch {
      navigate("/topics");
    } finally {
      setStartingDrill(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-[76px_minmax(0,1fr)] bg-paper font-body text-ink max-[760px]:grid-cols-1">
      <NavRail />

      <main className="max-w-[1500px] px-10 pt-[34px] pb-[70px] max-[760px]:px-4 max-[760px]:pt-5 max-[760px]:pb-24">
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <select
            value={subjectCode}
            onChange={(e) => handleSubjectChange(Number(e.target.value))}
            className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 font-body text-sm font-medium text-ink"
          >
            {accessibleSubjects.map((s) => {
              const liveCount = catalog?.subjects?.find((c) => c.code === s.code)?.count;
              return (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.code}){liveCount !== undefined ? ` · ${liveCount}` : ""}
                </option>
              );
            })}
          </select>
          <select
            value={paperNum}
            onChange={(e) => setPaperNum(Number(e.target.value))}
            className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 font-body text-sm font-medium text-ink"
          >
            {currentSubject.papers.map((p) => {
              const pCount = catalog?.subjects
                ?.find((c) => c.code === subjectCode)
                ?.papers.find((cp) => cp.paper === p.paper)?.count;
              return (
                <option key={p.paper} value={p.paper}>
                  {p.name}{pCount !== undefined ? ` (${pCount})` : ""}
                </option>
              );
            })}
          </select>
          {accessibleSubjects.length < SYLLABUS_SUBJECTS.length && (
            <Link
              to="/settings#subjects"
              className="ml-1 text-xs font-medium text-graphite hover:text-cobalt hover:underline"
            >
              Request more subjects
            </Link>
          )}
        </div>

        {loading && <p className="text-graphite">Loading metrics…</p>}
        {error && <p className="text-ember">{error}</p>}

        {!loading && !error && rows && (
          <DashboardContent
            rows={rows}
            componentLabel={`${currentSubject.code} ${currentPaper.shortName}`}
            mistakeCount={mistakes.length}
            onRetryMistakes={() => {
              if (mistakes.length > 0) {
                navigate("/practice", { state: { questions: mistakes.slice(0, DRILL_LENGTH) } });
              }
            }}
            onStartDrill={startDrill}
            startingDrill={startingDrill}
          />
        )}
      </main>
    </div>
  );
}

function DashboardContent({
  rows,
  componentLabel,
  mistakeCount,
  onRetryMistakes,
  onStartDrill,
  startingDrill,
}: {
  rows: TopicRow[];
  componentLabel: string;
  mistakeCount: number;
  onRetryMistakes: () => void;
  onStartDrill: (values: string[], limit?: number) => void;
  startingDrill: boolean;
}) {
  const totalInPaper = rows.reduce((sum, r) => sum + r.total, 0);
  const ranked = [...rows].sort((a, b) => b.mastery - a.mastery);
  const withQuestions = rows.filter((r) => r.total > 0);
  const pool = withQuestions.length > 0 ? withQuestions : rows;
  const weakest = [...pool].sort((a, b) => a.mastery - b.mastery || b.total - a.total).slice(0, 3);
  const weak = weakest[0];

  const unseenInWeakest = weakest.reduce((sum, t) => sum + Math.max(0, t.total - t.attempted), 0);
  const unseenInPaper = rows.reduce((sum, t) => sum + Math.max(0, t.total - t.attempted), 0);
  const drillTopics =
    unseenInWeakest > 0
      ? weakest.map((t) => t.value)
      : rows.filter((t) => t.total > t.attempted).map((t) => t.value);
  const drillCount = Math.min(DRILL_LENGTH, unseenInWeakest > 0 ? unseenInWeakest : unseenInPaper);
  const estMinutes = Math.max(5, Math.round(drillCount * 4.5));
  const activeTopicsCount =
    weakest.filter((t) => t.total > t.attempted).length || Math.min(3, drillTopics.length);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_296px] items-start gap-[46px] max-[1120px]:grid-cols-1">
      <div className="min-w-0">
        {totalInPaper === 0 ? (
          <>
            <h1 className="mb-1.5 font-display text-[32px] font-semibold leading-[1.15]">
              No reviewed questions in {componentLabel}
            </h1>
            <p className="mb-[26px] text-base text-graphite">
              Select another subject or paper component above.
            </p>
          </>
        ) : (
          <>
            <h1 className="mb-1.5 font-display text-[32px] font-semibold leading-[1.15]">
              Lowest mastery: {weak.name}
            </h1>
            <p className="mb-[26px] text-base text-graphite">
              {weak.attempted}/{weak.total} questions attempted
              {weak.marksPossible > 0
                ? ` · ${weak.mastery}% mastery.`
                : " · 0 attempts recorded."}
            </p>

            <section className="rounded-xl border border-line bg-surface px-[30px] py-7 shadow-[0_1px_2px_rgba(16,24,39,.06),0_10px_30px_rgba(16,24,39,.12)] max-[760px]:px-[22px]">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <div className="min-w-0">
                  <h2 className="mb-2.5 font-display text-[22px] font-semibold">Recommended session</h2>
                  <div className="flex flex-wrap items-baseline gap-x-[26px] gap-y-2.5">
                    <div className="flex items-baseline gap-[7px]">
                      <span className="font-display text-[21px] font-semibold [font-variant-numeric:tabular-nums]">
                        {drillCount}
                      </span>
                      <span className="text-[15px] text-graphite">
                        {drillCount === 1 ? "question" : "questions"}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-[7px]">
                      <span className="font-display text-[21px] font-semibold [font-variant-numeric:tabular-nums]">
                        {drillCount > 0 ? `~${estMinutes} min` : "—"}
                      </span>
                      <span className="text-[15px] text-graphite">est. duration</span>
                    </div>
                    <div className="flex items-baseline gap-[7px]">
                      <span className="font-display text-[21px] font-semibold [font-variant-numeric:tabular-nums]">
                        {activeTopicsCount}
                      </span>
                      <span className="text-[15px] text-graphite">
                        {activeTopicsCount === 1 ? "topic" : "topics"}
                      </span>
                    </div>
                  </div>
                  <p className="mt-3.5 max-w-[44ch] text-[15px] leading-[1.55] text-graphite">
                    {drillCount > 0
                      ? `Prioritized from lowest-mastery topics: ${weakest.map((t) => t.name).join(", ")}. Excludes attempted questions.`
                      : `All questions in ${componentLabel} attempted. Use Custom session to reattempt specific topics.`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={startingDrill || drillCount === 0}
                  onClick={() => onStartDrill(drillTopics)}
                  className="cursor-pointer rounded-lg border-none bg-cobalt px-[30px] py-[17px] font-body text-[17px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {startingDrill ? "Preparing session…" : "Start session"}
                </button>
              </div>
            </section>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-0.5 pt-4">
              <Link
                to="/topics"
                className="rounded-lg border border-line px-[18px] py-3 font-body text-[15px] font-medium text-ink hover:border-graphite focus-visible:outline focus-visible:outline-2 focus-visible:outline-cobalt"
              >
                Custom session
              </Link>
              {mistakeCount > 0 && (
                <button
                  type="button"
                  onClick={onRetryMistakes}
                  className="cursor-pointer rounded-lg border border-ember bg-transparent px-[18px] py-3 font-body text-[15px] font-medium text-ember transition-colors hover:bg-[rgba(184,87,8,.08)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                >
                  Retry mistakes ({mistakeCount})
                </button>
              )}
              <span className="text-sm text-graphite">Filter by subject, component, topic, year, series, and variant.</span>
            </div>
          </>
        )}
      </div>

      <aside className="sticky top-[34px] w-[296px] max-[1120px]:static max-[1120px]:w-auto">
        <div className="mb-1 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[19px] font-semibold">Mastery</h2>
          <span className="text-[13px] text-graphite">{componentLabel}</span>
        </div>
        <p className="mb-4 text-[13px] text-graphite">{rows.length} syllabus topics, sorted descending.</p>

        <div className="border-t border-line">
          {ranked.map((m) => (
            <Link
              key={m.value}
              to="/progress"
              className="block border-b border-line py-[11px] transition-colors hover:bg-tint focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cobalt"
            >
              <div className="mb-1.5 flex items-baseline justify-between gap-2.5">
                <span className="text-sm font-medium">{m.name}</span>
                <span className="font-display text-[13px] font-semibold text-graphite [font-variant-numeric:tabular-nums]">
                  {m.mastery}%
                </span>
              </div>
              <div className="h-1.5 overflow-hidden bg-line">
                <div
                  className="h-full"
                  style={{
                    width: `${m.mastery}%`,
                    background: "linear-gradient(90deg, #3B5BDB, #B85708)",
                    backgroundSize: `${(10000 / Math.max(m.mastery, 1)).toFixed(0)}% 100%`,
                  }}
                />
              </div>
            </Link>
          ))}
        </div>

        {totalInPaper > 0 && (
          <div className="mt-[22px] border-t border-line pt-4">
            <h3 className="mb-2.5 font-display text-[15px] font-semibold">Needs work first</h3>
            <div className="flex flex-col gap-[9px]">
              {weakest.map((w) => (
                <div key={w.value}>
                  <div className="text-sm font-medium">{w.name}</div>
                  <div className="mt-px text-[13px] text-graphite">
                    {w.attempted} of {w.total} attempted, {w.mastery}% mastery
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
