import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getAdminOverviewRequest,
  reviewAllQuestionsRequest,
  type AdminOverviewResponse,
} from "../../lib/api";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { AttemptsChart } from "../../components/admin/AttemptsChart";

export function AdminDashboard() {
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [approvingAll, setApprovingAll] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  const loadOverview = useCallback(() => {
    return getAdminOverviewRequest()
      .then((res) => setData(res))
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load admin overview");
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAdminOverviewRequest()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load admin overview");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleApproveAll() {
    if (!data || data.questions.unreviewed === 0 || approvingAll) return;
    if (
      !window.confirm(
        `Approve all ${data.questions.unreviewed} unreviewed questions across all subjects? They will become live to students immediately.`,
      )
    ) {
      return;
    }

    setApprovingAll(true);
    setActionMessage("");
    setError("");
    try {
      const res = await reviewAllQuestionsRequest();
      setActionMessage(res.message);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve all questions");
    } finally {
      setApprovingAll(false);
    }
  }

  const totalQ = data?.questions.total ?? 0;
  const reviewedQ = data?.questions.reviewed ?? 0;
  const unreviewedQ = data?.questions.unreviewed ?? 0;
  const reviewPct = totalQ > 0 ? Math.round((reviewedQ / totalQ) * 100) : 0;

  return (
    <div className="min-h-screen bg-admin-paper font-body text-[14px] text-admin-ink">
      <AdminHeader active="overview" />

      <div className="mx-auto max-w-[1120px] p-5">
        {loading && <p className="text-admin-graphite">Loading admin overview…</p>}
        {error && <p className="text-ember">{error}</p>}

        {!loading && !error && data && (
          <>
            {/* Top KPI strip */}
            <div className="mb-5 grid grid-cols-5 border border-admin-line bg-surface max-[900px]:grid-cols-2 max-[520px]:grid-cols-1">
              <div className="border-r border-admin-line px-[18px] py-4 max-[900px]:border-b">
                <div className="font-display text-[26px] font-semibold leading-none [font-variant-numeric:tabular-nums]">
                  {totalQ}
                </div>
                <div className="mt-[5px] text-[13px] leading-[1.4] text-admin-graphite">
                  questions ({reviewedQ} live)
                </div>
              </div>
              <div className="border-r border-admin-line px-[18px] py-4 max-[900px]:border-b max-[900px]:border-r-0">
                <div
                  className="font-display text-[26px] font-semibold leading-none [font-variant-numeric:tabular-nums]"
                  style={{ color: unreviewedQ > 0 ? "var(--color-ember)" : "var(--color-admin-ink)" }}
                >
                  {unreviewedQ}
                </div>
                <div className="mt-[5px] text-[13px] leading-[1.4] text-admin-graphite">
                  in review queue ({reviewPct}% live)
                </div>
              </div>
              <div className="border-r border-admin-line px-[18px] py-4 max-[900px]:border-b">
                <div className="font-display text-[26px] font-semibold leading-none [font-variant-numeric:tabular-nums]">
                  {data.users.total}
                </div>
                <div className="mt-[5px] text-[13px] leading-[1.4] text-admin-graphite">
                  users ({data.users.verified} verified · +{data.users.newLast7Days} this week)
                </div>
              </div>
              <div className="border-r border-admin-line px-[18px] py-4 max-[900px]:border-b max-[900px]:border-r-0">
                <div className="font-display text-[26px] font-semibold leading-none [font-variant-numeric:tabular-nums]">
                  {data.users.activeLast7Days}
                </div>
                <div className="mt-[5px] text-[13px] leading-[1.4] text-admin-graphite">
                  active students (7d)
                </div>
              </div>
              <div className="px-[18px] py-4 max-[900px]:col-span-2 max-[520px]:col-span-1">
                <div className="font-display text-[26px] font-semibold leading-none [font-variant-numeric:tabular-nums]">
                  {data.activity.totalAttempts}
                </div>
                <div className="mt-[5px] text-[13px] leading-[1.4] text-admin-graphite">
                  attempts ({data.activity.attemptsLast7Days} in 7d · {data.activity.avgAccuracyPct}% avg)
                </div>
              </div>
            </div>

            {/* Questions solved analytics graphs */}
            {data.activity.dailyAttempts && data.activity.attemptsBySubject && (
              <AttemptsChart
                daily={data.activity.dailyAttempts}
                bySubject={data.activity.attemptsBySubject}
              />
            )}

            {/* All Subjects Coverage */}
            <section className="mb-5 border border-admin-line bg-surface px-5 pb-5 pt-[18px]">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2.5">
                <div>
                  <h2 className="font-display text-[15px] font-semibold">
                    Question bank coverage — all subjects ({data.subjects.length})
                  </h2>
                  <p className="mt-0.5 text-[12px] text-admin-graphite">
                    Only reviewed questions are visible to students. Click any subject to browse or review its drafts.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[13px] font-medium">
                  {unreviewedQ > 0 && (
                    <button
                      type="button"
                      disabled={approvingAll}
                      onClick={() => void handleApproveAll()}
                      className="cursor-pointer border-none bg-cobalt px-3 py-1.5 text-xs font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press disabled:opacity-50"
                    >
                      {approvingAll ? "Approving…" : `Approve all (${unreviewedQ})`}
                    </button>
                  )}
                  <Link to="/admin/queue" className="text-ember hover:underline">
                    Open review queue ({unreviewedQ})
                  </Link>
                  <Link to="/admin/questions/all" className="text-cobalt hover:underline">
                    View all questions
                  </Link>
                </div>
              </div>
              {actionMessage && (
                <p className="mb-3 text-xs font-medium text-cobalt">{actionMessage}</p>
              )}

              <div className="border-t border-admin-line">
                <div className="grid grid-cols-[minmax(180px,1.2fr)_minmax(180px,1.4fr)_80px_80px_80px_auto] gap-3 border-b border-admin-line py-2 text-xs text-admin-graphite max-[820px]:hidden">
                  <span>Subject</span>
                  <span>Reviewed coverage & papers</span>
                  <span className="text-right">Live</span>
                  <span className="text-right">In review</span>
                  <span className="text-right">Students</span>
                  <span className="text-right">Actions</span>
                </div>

                {data.subjects.map((subj) => {
                  const pct = subj.total > 0 ? Math.round((subj.reviewed / subj.total) * 100) : 0;
                  return (
                    <div
                      key={subj.code}
                      className="grid grid-cols-[minmax(180px,1.2fr)_minmax(180px,1.4fr)_80px_80px_80px_auto] items-center gap-3 border-b border-admin-line py-3 last:border-b-0 max-[820px]:grid-cols-1"
                    >
                      <div>
                        <div className="font-display text-[14px] font-semibold text-admin-ink">
                          {subj.name}{" "}
                          <span className="font-body text-xs font-normal text-admin-graphite">
                            {subj.code}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {subj.papers.map((p) => (
                            <span
                              key={p.paper}
                              title={`${p.name}: ${p.reviewed} live, ${p.unreviewed} in review`}
                              className="border border-admin-line bg-admin-paper px-1.5 py-0.5 text-[11px] text-admin-graphite [font-variant-numeric:tabular-nums]"
                            >
                              P{p.paper}: {p.reviewed}/{p.total}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="h-[7px] flex-1 overflow-hidden bg-admin-line">
                          <div
                            className="h-full"
                            style={{
                              width: `${pct}%`,
                              background: "linear-gradient(90deg, #3B5BDB, #B85708)",
                              backgroundSize: `${(10000 / Math.max(pct, 1)).toFixed(0)}% 100%`,
                            }}
                          />
                        </div>
                        <span className="w-[34px] text-right text-xs text-admin-graphite [font-variant-numeric:tabular-nums]">
                          {pct}%
                        </span>
                      </div>

                      <span className="text-right font-display text-[15px] font-semibold [font-variant-numeric:tabular-nums] max-[820px]:text-left">
                        <span className="hidden text-xs font-normal text-admin-graphite max-[820px]:inline">Live: </span>
                        {subj.reviewed}
                      </span>

                      <span
                        className="text-right text-sm [font-variant-numeric:tabular-nums] max-[820px]:text-left"
                        style={{
                          color: subj.unreviewed > 0 ? "var(--color-ember)" : "var(--color-admin-graphite)",
                        }}
                      >
                        <span className="hidden text-xs text-admin-graphite max-[820px]:inline">In review: </span>
                        {subj.unreviewed || "—"}
                      </span>

                      <span className="text-right text-sm text-admin-graphite [font-variant-numeric:tabular-nums] max-[820px]:text-left">
                        <span className="hidden text-xs max-[820px]:inline">Students: </span>
                        {subj.studentCount}
                      </span>

                      <div className="flex justify-end gap-3 whitespace-nowrap text-[13px] font-medium max-[820px]:justify-start">
                        <Link
                          to={`/admin/questions/all?code=${subj.code}`}
                          className="text-cobalt hover:underline"
                        >
                          Browse
                        </Link>
                        {subj.unreviewed > 0 && (
                          <Link
                            to={`/admin/queue?code=${subj.code}`}
                            className="text-ember hover:underline"
                          >
                            Review ({subj.unreviewed})
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* User & Engagement Snapshot */}
            <section className="border border-admin-line bg-surface px-5 pb-5 pt-[18px]">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2.5">
                <div className="flex flex-wrap items-baseline gap-3">
                  <h2 className="font-display text-[15px] font-semibold">Users & engagement</h2>
                  {(data.users.pendingSubjectRequests ?? 0) > 0 && (
                    <Link
                      to="/admin/users"
                      className="text-xs font-semibold text-ember hover:underline"
                    >
                      {data.users.pendingSubjectRequests} pending subject{" "}
                      {data.users.pendingSubjectRequests === 1 ? "request" : "requests"} →
                    </Link>
                  )}
                </div>
                <Link to="/admin/users" className="text-[13px] font-medium text-cobalt hover:underline">
                  Manage all users →
                </Link>
              </div>
              <div className="grid grid-cols-4 gap-3 border-t border-admin-line pt-3.5 max-[720px]:grid-cols-2">
                <div className="border border-admin-line bg-admin-paper px-3.5 py-2.5">
                  <div className="text-xs text-admin-graphite">Students / Admins</div>
                  <div className="mt-1 font-display text-lg font-semibold [font-variant-numeric:tabular-nums]">
                    {data.users.students} <span className="text-xs font-normal text-admin-graphite">/ {data.users.admins}</span>
                  </div>
                </div>
                <div className="border border-admin-line bg-admin-paper px-3.5 py-2.5">
                  <div className="text-xs text-admin-graphite">Verified / Unverified</div>
                  <div className="mt-1 font-display text-lg font-semibold [font-variant-numeric:tabular-nums]">
                    {data.users.verified}{" "}
                    <span className="text-xs font-normal text-ember">/ {data.users.unverified}</span>
                  </div>
                </div>
                <div className="border border-admin-line bg-admin-paper px-3.5 py-2.5">
                  <div className="text-xs text-admin-graphite">Onboarded / Google SSO</div>
                  <div className="mt-1 font-display text-lg font-semibold [font-variant-numeric:tabular-nums]">
                    {data.users.onboarded}{" "}
                    <span className="text-xs font-normal text-admin-graphite">/ {data.users.googleAuth}</span>
                  </div>
                </div>
                <div className="border border-admin-line bg-admin-paper px-3.5 py-2.5">
                  <div className="text-xs text-admin-graphite">New signups (7d / 30d)</div>
                  <div className="mt-1 font-display text-lg font-semibold [font-variant-numeric:tabular-nums]">
                    +{data.users.newLast7Days}{" "}
                    <span className="text-xs font-normal text-admin-graphite">/ +{data.users.newLast30Days}</span>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
