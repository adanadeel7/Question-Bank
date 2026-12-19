import { useCallback, useEffect, useState } from "react";
import {
  deleteAdminUserRequest,
  getAdminOverviewRequest,
  getAdminSubjectRequestsRequest,
  getAdminUsersRequest,
  resolveSubjectRequestRequest,
  updateAdminUserRoleRequest,
  verifyAdminUserRequest,
  type AdminOverviewResponse,
  type AdminSubjectRequestItem,
  type AdminUserItem,
} from "../../lib/api";
import { AdminHeader } from "../../components/admin/AdminHeader";
import { useAuth } from "../../context/AuthContext";
import { SYLLABUS_SUBJECTS } from "../../lib/syllabus";

const SUBJECT_NAME_BY_CODE = new Map(SYLLABUS_SUBJECTS.map((s) => [String(s.code), s.name]));

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function AdminUsers() {
  const { user: currentUser } = useAuth();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [subjectRequests, setSubjectRequests] = useState<AdminSubjectRequestItem[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "student" | "admin">("all");
  const [verifiedFilter, setVerifiedFilter] = useState<"all" | "true" | "false">("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rowError, setRowError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOverview = useCallback(() => {
    getAdminOverviewRequest()
      .then((res) => setOverview(res))
      .catch(() => {});
    getAdminSubjectRequestsRequest()
      .then((res) => setSubjectRequests(res.requests))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getAdminUsersRequest({
      search: search || undefined,
      role: roleFilter === "all" ? undefined : roleFilter,
      verified: verifiedFilter === "all" ? undefined : verifiedFilter,
      page,
      limit: 25,
    })
      .then((res) => {
        if (cancelled) return;
        setUsers(res.users);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load users");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [search, roleFilter, verifiedFilter, page]);

  async function handleRoleToggle(u: AdminUserItem) {
    const nextRole = u.role === "admin" ? "student" : "admin";
    const actionLabel = nextRole === "admin" ? `Promote ${u.email} to admin?` : `Revoke admin access for ${u.email}?`;
    if (!window.confirm(actionLabel)) return;

    setRowError("");
    setBusyId(u._id);
    try {
      await updateAdminUserRoleRequest(u._id, nextRole);
      setUsers((prev) => prev.map((x) => (x._id === u._id ? { ...x, role: nextRole } : x)));
      loadOverview();
    } catch (err) {
      setRowError(err instanceof Error ? err.message : "Could not update user role");
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerify(u: AdminUserItem) {
    setRowError("");
    setBusyId(u._id);
    try {
      await verifyAdminUserRequest(u._id);
      setUsers((prev) => prev.map((x) => (x._id === u._id ? { ...x, isEmailVerified: true } : x)));
      loadOverview();
    } catch (err) {
      setRowError(err instanceof Error ? err.message : "Could not verify user");
    } finally {
      setBusyId(null);
    }
  }

  async function handleResolveRequest(
    reqItem: AdminSubjectRequestItem,
    action: "approve" | "reject",
  ) {
    const key = `${reqItem.userId}:${reqItem.code}`;
    setRowError("");
    setBusyId(key);
    try {
      await resolveSubjectRequestRequest(reqItem.userId, reqItem.code, action);
      setSubjectRequests((prev) =>
        prev.filter((r) => !(r.userId === reqItem.userId && r.code === reqItem.code)),
      );
      if (action === "approve") {
        setUsers((prev) =>
          prev.map((u) =>
            u._id === reqItem.userId && !u.subjects.includes(reqItem.code)
              ? { ...u, subjects: [...u.subjects, reqItem.code] }
              : u,
          ),
        );
      }
      loadOverview();
    } catch (err) {
      setRowError(err instanceof Error ? err.message : "Could not update subject request");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(u: AdminUserItem) {
    if (
      !window.confirm(
        `Delete ${u.name} (${u.email}) permanently? This also removes all ${u.attemptCount} of their recorded attempts.`,
      )
    ) {
      return;
    }

    setRowError("");
    setBusyId(u._id);
    try {
      await deleteAdminUserRequest(u._id);
      setUsers((prev) => prev.filter((x) => x._id !== u._id));
      setTotal((t) => Math.max(0, t - 1));
      loadOverview();
    } catch (err) {
      setRowError(err instanceof Error ? err.message : "Could not delete user");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen bg-admin-paper font-body text-[14px] text-admin-ink">
      <AdminHeader active="users" />

      <main className="mx-auto max-w-[1200px] px-5 py-8">
        <div className="mb-1 flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-2xl font-semibold">Users & management</h1>
          <span className="text-[13px] text-admin-graphite [font-variant-numeric:tabular-nums]">
            {total} matching account{total === 1 ? "" : "s"}
          </span>
        </div>
        <p className="mb-5 text-[13px] text-admin-graphite">
          Monitor signups, email verification, practice activity, and manage admin permissions.
        </p>

        {/* Summary KPI Strip */}
        {overview && (
          <div className="mb-5 grid grid-cols-5 border border-admin-line bg-surface max-[900px]:grid-cols-2 max-[520px]:grid-cols-1">
            <div className="border-r border-admin-line px-4 py-3.5 max-[900px]:border-b">
              <div className="font-display text-2xl font-semibold leading-none [font-variant-numeric:tabular-nums]">
                {overview.users.total}
              </div>
              <div className="mt-1 text-xs text-admin-graphite">
                total users ({overview.users.admins} admin{overview.users.admins === 1 ? "" : "s"})
              </div>
            </div>
            <div className="border-r border-admin-line px-4 py-3.5 max-[900px]:border-b max-[900px]:border-r-0">
              <div className="font-display text-2xl font-semibold leading-none [font-variant-numeric:tabular-nums]">
                {overview.users.verified}
              </div>
              <div className="mt-1 text-xs text-admin-graphite">
                verified ({overview.users.unverified} unverified)
              </div>
            </div>
            <div className="border-r border-admin-line px-4 py-3.5 max-[900px]:border-b">
              <div className="font-display text-2xl font-semibold leading-none [font-variant-numeric:tabular-nums]">
                {overview.users.activeLast7Days}
              </div>
              <div className="mt-1 text-xs text-admin-graphite">active in last 7 days</div>
            </div>
            <div className="border-r border-admin-line px-4 py-3.5 max-[900px]:border-b max-[900px]:border-r-0">
              <div className="font-display text-2xl font-semibold leading-none [font-variant-numeric:tabular-nums]">
                +{overview.users.newLast7Days}
              </div>
              <div className="mt-1 text-xs text-admin-graphite">
                new in 7d (+{overview.users.newLast30Days} in 30d)
              </div>
            </div>
            <div className="px-4 py-3.5 max-[900px]:col-span-2 max-[520px]:col-span-1">
              <div className="font-display text-2xl font-semibold leading-none [font-variant-numeric:tabular-nums]">
                {overview.activity.totalAttempts}
              </div>
              <div className="mt-1 text-xs text-admin-graphite">
                total attempts ({overview.activity.avgAccuracyPct}% avg score)
              </div>
            </div>
          </div>
        )}

        {/* Pending Subject Access Requests */}
        {subjectRequests.length > 0 && (
          <section className="mb-6 border border-ember bg-surface px-5 pb-4 pt-4">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[15px] font-semibold text-admin-ink">
                Pending subject access requests ({subjectRequests.length})
              </h2>
              <span className="text-xs text-admin-graphite">
                Approving unlocks the subject immediately for the student.
              </span>
            </div>
            <div className="divide-y divide-admin-line border-t border-admin-line">
              {subjectRequests.map((reqItem) => {
                const key = `${reqItem.userId}:${reqItem.code}`;
                const subjName = SUBJECT_NAME_BY_CODE.get(reqItem.code) ?? reqItem.code;
                return (
                  <div
                    key={key}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[13px]"
                  >
                    <div>
                      <span className="font-medium text-admin-ink">{reqItem.name}</span>{" "}
                      <span className="text-xs text-admin-graphite">({reqItem.email})</span>
                      <span className="mx-2 text-admin-graphite">→</span>
                      <strong className="font-semibold text-cobalt">
                        {subjName} ({reqItem.code})
                      </strong>
                      {reqItem.reason && (
                        <div className="mt-0.5 text-xs text-admin-graphite">
                          Note: {reqItem.reason}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 text-xs font-semibold">
                      <button
                        type="button"
                        disabled={busyId === key}
                        onClick={() => void handleResolveRequest(reqItem, "approve")}
                        className="cursor-pointer border-none bg-cobalt px-3 py-1.5 text-cobalt-ink hover:bg-cobalt-press disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === key}
                        onClick={() => void handleResolveRequest(reqItem, "reject")}
                        className="cursor-pointer border border-ember bg-transparent px-3 py-1.5 text-ember hover:bg-[rgba(184,87,8,.08)] disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Filters */}
        <div className="mb-4 flex flex-wrap gap-2">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name or email…"
            className="min-w-[240px] flex-1 border border-admin-line bg-surface px-3 py-2 text-sm text-admin-ink placeholder:text-admin-graphite focus:border-cobalt focus:outline-none"
          />
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as "all" | "student" | "admin");
              setPage(1);
            }}
            className="cursor-pointer border border-admin-line bg-surface px-2.5 py-2 text-sm font-medium"
          >
            <option value="all">All roles</option>
            <option value="student">Students</option>
            <option value="admin">Admins</option>
          </select>
          <select
            value={verifiedFilter}
            onChange={(e) => {
              setVerifiedFilter(e.target.value as "all" | "true" | "false");
              setPage(1);
            }}
            className="cursor-pointer border border-admin-line bg-surface px-2.5 py-2 text-sm font-medium"
          >
            <option value="all">All verification</option>
            <option value="true">Verified only</option>
            <option value="false">Unverified only</option>
          </select>
        </div>

        {rowError && <p className="mb-3 text-sm text-ember">{rowError}</p>}
        {loading && <p className="text-admin-graphite">Loading users…</p>}
        {error && <p className="text-ember">{error}</p>}

        {!loading && !error && (
          <>
            {users.length === 0 ? (
              <p className="py-8 text-sm text-admin-graphite">No users match these filters.</p>
            ) : (
              <div className="overflow-x-auto border border-admin-line bg-surface">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-admin-line bg-admin-paper text-xs font-semibold text-admin-graphite">
                      <th className="px-3.5 py-2.5">User</th>
                      <th className="px-3.5 py-2.5">Status</th>
                      <th className="px-3.5 py-2.5">Subjects & Session</th>
                      <th className="px-3.5 py-2.5 text-right">Attempts</th>
                      <th className="px-3.5 py-2.5 text-right">Avg score</th>
                      <th className="px-3.5 py-2.5">Joined / Active</th>
                      <th className="px-3.5 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const isSelf = currentUser?.id === u._id || currentUser?.email === u.email;
                      return (
                        <tr key={u._id} className="border-b border-admin-line last:border-b-0">
                          <td className="px-3.5 py-3">
                            <div className="font-medium text-admin-ink">
                              {u.name}
                              {isSelf && (
                                <span className="ml-1.5 border border-admin-line bg-admin-paper px-1.5 py-0.5 text-[10px] font-semibold text-admin-graphite">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-admin-graphite">
                              {u.email} ·{" "}
                              <span className="uppercase">{u.authProvider}</span>
                            </div>
                          </td>
                          <td className="px-3.5 py-3 whitespace-nowrap">
                            <div className="flex flex-wrap gap-1.5">
                              <span
                                className="border px-1.5 py-0.5 text-[11px] font-semibold"
                                style={{
                                  borderColor:
                                    u.role === "admin"
                                      ? "var(--color-cobalt)"
                                      : "var(--color-admin-line)",
                                  color:
                                    u.role === "admin"
                                      ? "var(--color-cobalt)"
                                      : "var(--color-admin-graphite)",
                                }}
                              >
                                {u.role}
                              </span>
                              <span
                                className="border px-1.5 py-0.5 text-[11px] font-medium"
                                style={{
                                  borderColor: u.isEmailVerified
                                    ? "var(--color-admin-line)"
                                    : "var(--color-ember)",
                                  color: u.isEmailVerified
                                    ? "var(--color-admin-ink)"
                                    : "var(--color-ember)",
                                }}
                              >
                                {u.isEmailVerified ? "verified" : "unverified"}
                              </span>
                            </div>
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="flex flex-wrap gap-1">
                              {u.subjects.length > 0 ? (
                                u.subjects.map((code) => (
                                  <span
                                    key={code}
                                    title={SUBJECT_NAME_BY_CODE.get(code) ?? code}
                                    className="border border-admin-line bg-admin-paper px-1.5 py-0.5 text-[11px] text-admin-graphite [font-variant-numeric:tabular-nums]"
                                  >
                                    {code}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs text-admin-graphite">—</span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-admin-graphite">{u.examSession}</div>
                          </td>
                          <td className="px-3.5 py-3 text-right font-medium [font-variant-numeric:tabular-nums]">
                            {u.attemptCount}
                          </td>
                          <td className="px-3.5 py-3 text-right [font-variant-numeric:tabular-nums]">
                            {u.accuracyPct !== null ? `${u.accuracyPct}%` : "—"}
                          </td>
                          <td className="px-3.5 py-3 whitespace-nowrap text-xs text-admin-graphite [font-variant-numeric:tabular-nums]">
                            <div>Joined: {formatDate(u.createdAt)}</div>
                            <div>Active: {formatDate(u.lastActiveAt)}</div>
                          </td>
                          <td className="px-3.5 py-3 text-right whitespace-nowrap">
                            <div className="flex justify-end gap-2.5 text-xs font-medium">
                              {!u.isEmailVerified && (
                                <button
                                  type="button"
                                  disabled={busyId === u._id}
                                  onClick={() => void handleVerify(u)}
                                  className="cursor-pointer border-none bg-transparent p-0 text-admin-ink hover:underline disabled:opacity-45"
                                >
                                  Verify
                                </button>
                              )}
                              {!isSelf && (
                                <button
                                  type="button"
                                  disabled={busyId === u._id}
                                  onClick={() => void handleRoleToggle(u)}
                                  className="cursor-pointer border-none bg-transparent p-0 text-cobalt hover:underline disabled:opacity-45"
                                >
                                  {u.role === "admin" ? "Revoke admin" : "Make admin"}
                                </button>
                              )}
                              {!isSelf && (
                                <button
                                  type="button"
                                  disabled={busyId === u._id}
                                  onClick={() => void handleDelete(u)}
                                  className="cursor-pointer border-none bg-transparent p-0 text-ember hover:underline disabled:opacity-45"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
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
                  Page {page} of {totalPages} ({total} total)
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
