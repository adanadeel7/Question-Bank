import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { NavRail } from "../components/NavRail";
import { StudentProgressCharts } from "../components/StudentProgressCharts";
import { useAuth } from "../context/AuthContext";
import { useTopicStats, type TopicRow } from "../hooks/useTopicStats";
import type { ApiDailyActivity } from "../lib/api";
import { buildDrillQuestions } from "../lib/drill";
import { getAccessibleSubjects, getPaper, getSubject } from "../lib/syllabus";

export function Progress() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const accessibleSubjects = useMemo(() => getAccessibleSubjects(user), [user]);
  const [subjectCode, setSubjectCode] = useState(() => accessibleSubjects[0].code);
  const [paperNum, setPaperNum] = useState(() => accessibleSubjects[0].papers[0].paper);
  const {
    rows,
    dailyActivity,
    totalAttempted,
    totalMarksScored,
    totalMarksPossible,
    overallMinPerMark,
    loading,
    error,
  } = useTopicStats(subjectCode, paperNum);
  const [sort, setSort] = useState<"weakest" | "strongest">("weakest");
  const [startingDrill, setStartingDrill] = useState(false);

  const currentSubject = getSubject(subjectCode);
  const currentPaper = getPaper(subjectCode, paperNum);

  function handleSubjectChange(nextCode: number) {
    const subj = getSubject(nextCode);
    setSubjectCode(nextCode);
    setPaperNum(subj.papers[0].paper);
  }

  async function startDrill(weakestValues: string[]) {
    setStartingDrill(true);
    try {
      const questions = await buildDrillQuestions(weakestValues, 8, {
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

      <main className="max-w-[1400px] px-10 pb-[70px] pt-[34px] max-[760px]:px-4 max-[760px]:pb-24 max-[760px]:pt-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-[28px] font-semibold">Progress</h1>
          <div className="flex flex-wrap gap-2">
            <select
              value={subjectCode}
              onChange={(e) => handleSubjectChange(Number(e.target.value))}
              className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 font-body text-sm font-medium text-ink"
            >
              {accessibleSubjects.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
            <select
              value={paperNum}
              onChange={(e) => setPaperNum(Number(e.target.value))}
              className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 font-body text-sm font-medium text-ink"
            >
              {currentSubject.papers.map((p) => (
                <option key={p.paper} value={p.paper}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading && <p className="text-graphite">Loading metrics…</p>}
        {error && <p className="text-ember">{error}</p>}

        {!loading && !error && rows && (
          <ProgressContent
            rows={rows}
            dailyActivity={dailyActivity}
            componentTitle={`${currentSubject.name} ${currentSubject.code} ${currentPaper.shortName}`}
            totalAttempted={totalAttempted}
            totalMarksScored={totalMarksScored}
            totalMarksPossible={totalMarksPossible}
            overallMinPerMark={overallMinPerMark}
            sort={sort}
            onSort={setSort}
            onStartDrill={startDrill}
            startingDrill={startingDrill}
          />
        )}
      </main>
    </div>
  );
}

const CAMBRIDGE_TARGET_MIN_PER_MARK = 1.46;

function ProgressContent({
  rows,
  dailyActivity,
  componentTitle,
  totalAttempted,
  totalMarksScored,
  totalMarksPossible,
  overallMinPerMark,
  sort,
  onSort,
  onStartDrill,
  startingDrill,
}: {
  rows: TopicRow[];
  dailyActivity: ApiDailyActivity[];
  componentTitle: string;
  totalAttempted: number;
  totalMarksScored: number;
  totalMarksPossible: number;
  overallMinPerMark: number | null;
  sort: "weakest" | "strongest";
  onSort: (s: "weakest" | "strongest") => void;
  onStartDrill: (values: string[]) => void;
  startingDrill: boolean;
}) {
  const sorted = [...rows].sort((a, b) => (sort === "weakest" ? a.mastery - b.mastery : b.mastery - a.mastery));
  const weakest = [...rows].sort((a, b) => a.mastery - b.mastery).slice(0, 3);
  const totalQ = rows.reduce((a, t) => a + t.total, 0);
  const doneQ = rows.reduce((a, t) => a + t.attempted, 0);
  const marksPercent = totalMarksPossible > 0 ? Math.round((totalMarksScored / totalMarksPossible) * 100) : 0;

  return (
    <>
      <p className="mb-[24px] text-[15px] text-graphite">
        {doneQ}/{totalQ} {componentTitle} questions attempted.
      </p>

      <StudentProgressCharts
        dailyActivity={dailyActivity}
        rows={rows}
        componentTitle={componentTitle}
      />

      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(320px,0.9fr)] items-start gap-[46px] max-[1120px]:grid-cols-1">
        <div className="min-w-0">
          <section>
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2.5">
              <h2 className="font-display text-[19px] font-semibold">Mastery by topic</h2>
              <div className="flex gap-1">
                {(["weakest", "strongest"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSort(s)}
                    className="cursor-pointer rounded-md border-none px-2.5 py-1.5 font-body text-[13px] font-medium hover:bg-tint"
                    style={{ background: sort === s ? "var(--color-tint)" : "transparent", color: sort === s ? "var(--color-cobalt)" : "var(--color-graphite)" }}
                  >
                    {s === "weakest" ? "Ascending" : "Descending"}
                  </button>
                ))}
              </div>
            </div>
            <p className="mb-3.5 text-sm text-graphite">
              Mastery equals marks earned divided by marks possible across attempted questions.
            </p>
            <div className="border-t border-line">
              {sorted.map((m) => {
                const isSlowAccurate =
                  m.minPerMark !== null &&
                  m.mastery >= 70 &&
                  m.minPerMark > CAMBRIDGE_TARGET_MIN_PER_MARK * 1.1;
                return (
                  <div key={m.value} className="grid grid-cols-[172px_minmax(0,1fr)_168px] items-center gap-4 border-b border-line py-3 max-[760px]:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="min-w-0">
                      <span className="block text-sm font-medium">{m.name}</span>
                      {isSlowAccurate && (
                        <span className="text-[11px] font-medium text-ember">
                          Accurate, pace slow ({m.minPerMark} min/m)
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-2.5 max-[760px]:hidden">
                      <div className="h-[7px] flex-1 overflow-hidden bg-line">
                        <div className="h-full" style={{ width: `${m.mastery}%`, background: "linear-gradient(90deg, #3B5BDB, #B85708)", backgroundSize: `${(10000 / Math.max(m.mastery, 1)).toFixed(0)}% 100%` }} />
                      </div>
                      <span className="w-[30px] text-right font-display text-[13px] font-semibold [font-variant-numeric:tabular-nums]">{m.mastery}%</span>
                    </div>
                    <div className="text-right text-[13px] text-graphite [font-variant-numeric:tabular-nums]">
                      <div>{m.attempted} of {m.total}</div>
                      {m.minPerMark !== null && (
                        <div
                          className="text-[11px]"
                          style={{
                            color:
                              m.minPerMark > CAMBRIDGE_TARGET_MIN_PER_MARK
                                ? "var(--color-ember)"
                                : "var(--color-graphite)",
                          }}
                        >
                          {m.minPerMark} min/mark
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-[30px]">
          <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface">
            <div className="border-b border-r border-line px-5 py-[18px]">
              <div className="font-display text-2xl font-semibold leading-none [font-variant-numeric:tabular-nums]">{totalAttempted}</div>
              <div className="mt-1.5 text-[13px] leading-[1.4] text-graphite">questions attempted</div>
            </div>
            <div className="border-b border-line px-5 py-[18px]">
              <div className="font-display text-2xl font-semibold leading-none [font-variant-numeric:tabular-nums]">{marksPercent}%</div>
              <div className="mt-1.5 text-[13px] leading-[1.4] text-graphite">marks earned overall</div>
            </div>
            <div className="col-span-2 px-5 py-[16px]">
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className="font-display text-xl font-semibold leading-none [font-variant-numeric:tabular-nums]"
                  style={{
                    color:
                      overallMinPerMark !== null && overallMinPerMark > CAMBRIDGE_TARGET_MIN_PER_MARK
                        ? "var(--color-ember)"
                        : "var(--color-ink)",
                  }}
                >
                  {overallMinPerMark !== null ? `${overallMinPerMark} min/mark` : "—"}
                </span>
                <span className="text-xs text-graphite [font-variant-numeric:tabular-nums]">
                  Target ≤ {CAMBRIDGE_TARGET_MIN_PER_MARK} min/mark
                </span>
              </div>
              <div className="mt-1 text-[13px] text-graphite">
                {overallMinPerMark === null
                  ? "Complete timed attempts to track exam pace"
                  : overallMinPerMark <= CAMBRIDGE_TARGET_MIN_PER_MARK
                    ? "On pace for Cambridge exam timing"
                    : "Slightly slower than exam pace — drill timed sets"}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-[22px] shadow-sh2">
            <h2 className="mb-1.5 font-display text-lg font-semibold">Lowest-mastery topics</h2>
            <p className="mb-4 text-sm leading-[1.55] text-graphite">
              {weakest.reduce((a, t) => a + Math.max(0, t.total - t.attempted), 0)} unattempted questions remaining across these topics.
            </p>
            <div className="mb-[18px] flex flex-col gap-2.5">
              {weakest.map((w) => (
                <div key={w.value} className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium">{w.name}</span>
                  <span className="font-display text-[13px] font-semibold text-graphite [font-variant-numeric:tabular-nums]">
                    {w.mastery}% · {w.attempted}/{w.total}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={startingDrill}
              onClick={() => onStartDrill(weakest.map((t) => t.value))}
              className="w-full cursor-pointer rounded-lg border-none bg-cobalt py-[15px] font-body text-base font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-60"
            >
              {startingDrill ? "Preparing session…" : "Start targeted session"}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
