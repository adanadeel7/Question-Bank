import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Monitor, Moon, Sun } from "lucide-react";
import { NavRail } from "../components/NavRail";
import { useAuth } from "../context/AuthContext";
import { useTheme, type ThemePreference } from "../context/ThemeContext";
import { forgotPasswordRequest } from "../lib/api";
import { SYLLABUS_SUBJECTS } from "../lib/syllabus";

const SESSIONS = ["May/June 2026", "Oct/Nov 2026", "Feb/Mar 2026", "Not sure yet"];

export function ProfileSettings() {
  const { user, logout, updateProfile, requestSubjectAccess, deleteAccount } = useAuth();
  const { preference, setPreference } = useTheme();
  const navigate = useNavigate();
  const [session, setSession] = useState(user?.examSession ?? "May/June 2026");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [reqBusyCode, setReqBusyCode] = useState<string | null>(null);
  const [reqMessage, setReqMessage] = useState("");
  const [reqError, setReqError] = useState("");
  const [pwState, setPwState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [pwError, setPwError] = useState("");
  const [deleteState, setDeleteState] = useState<"idle" | "confirming" | "deleting">("idle");
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (user?.examSession) setSession(user.examSession);
  }, [user?.examSession]);

  function flashSaved() {
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  }

  async function handleSelectSession(name: string) {
    const previous = session;
    setSession(name);
    setSaveError("");
    try {
      await updateProfile({ examSession: name });
      flashSaved();
    } catch (err) {
      setSession(previous);
      setSaveError(err instanceof Error ? err.message : "Could not save exam session");
    }
  }

  async function handlePasswordReset() {
    if (!user?.email || pwState === "sending") return;
    setPwState("sending");
    setPwError("");
    try {
      await forgotPasswordRequest(user.email);
      setPwState("sent");
    } catch (err) {
      setPwState("error");
      setPwError(err instanceof Error ? err.message : "Could not send reset email");
    }
  }

  async function handleDeleteAccount() {
    if (deleteState === "deleting") return;
    if (!deleteConfirmInput.trim()) {
      setDeleteError("Enter your current password (or email if you signed in with Google) to confirm.");
      return;
    }
    setDeleteState("deleting");
    setDeleteError("");
    try {
      const isEmail = deleteConfirmInput.trim().toLowerCase() === (user?.email ?? "").toLowerCase();
      await deleteAccount(
        isEmail ? { confirmEmail: deleteConfirmInput.trim() } : { password: deleteConfirmInput },
      );
      navigate("/");
    } catch (err) {
      setDeleteState("confirming");
      setDeleteError(err instanceof Error ? err.message : "Could not delete account");
    }
  }

  async function handleRequestSubject(code: string, name: string) {
    if (reqBusyCode) return;
    setReqBusyCode(code);
    setReqError("");
    setReqMessage("");
    try {
      await requestSubjectAccess(code);
      setReqMessage(`Requested access to ${name} (${code}). An admin will review it.`);
    } catch (err) {
      setReqError(err instanceof Error ? err.message : "Could not submit subject request");
    } finally {
      setReqBusyCode(null);
    }
  }

  async function handleSignOut() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="grid min-h-screen grid-cols-[76px_minmax(0,1fr)] bg-paper font-body text-ink max-[760px]:grid-cols-1">
      <NavRail />

      <main className="max-w-[1180px] px-10 pb-[70px] pt-[34px] max-[760px]:px-4 max-[760px]:pb-24 max-[760px]:pt-5">
        <div className="mb-2 flex flex-wrap items-baseline gap-x-[22px] gap-y-3">
          <h1 className="font-display text-[28px] font-semibold">Settings</h1>
          <span className="text-sm text-graphite">Changes save automatically.</span>
          <span className="ml-auto text-sm font-medium text-ember transition-opacity duration-[400ms]" style={{ opacity: saved ? 1 : 0 }}>
            Saved
          </span>
        </div>
        <p className="mb-7 text-[15px] text-graphite">Account: {user?.email}</p>
        {saveError && <p className="mb-4 text-sm text-ember">{saveError}</p>}

        <div className="grid grid-cols-[190px_minmax(0,1fr)] items-start gap-11 max-[1000px]:grid-cols-1">
          <nav className="sticky top-[34px] flex flex-col gap-0.5 max-[1000px]:hidden">
            {["Subjects", "Exam session", "Appearance", "Account"].map((label) => (
              <a key={label} href={`#${label.toLowerCase().replace(" ", "-")}`} className="rounded-md px-2.5 py-2 text-sm font-medium text-graphite hover:bg-tint hover:text-ink hover:no-underline">
                {label}
              </a>
            ))}
          </nav>

          <div className="flex min-w-0 flex-col gap-10">
            <section id="subjects">
              <h2 className="mb-1 font-display text-[19px] font-semibold">Subjects</h2>
              <p className="mb-3.5 text-sm text-graphite">
                {user?.role === "admin"
                  ? "Admin accounts have access to all subjects."
                  : "Your subjects are locked after onboarding. Request admin approval to unlock additional subjects."}
              </p>
              {reqMessage && <p className="mb-3 text-sm font-medium text-cobalt">{reqMessage}</p>}
              {reqError && <p className="mb-3 text-sm text-ember">{reqError}</p>}

              <div className="divide-y divide-line rounded-xl border border-line bg-surface">
                {SYLLABUS_SUBJECTS.map((subj) => {
                  const codeStr = String(subj.code);
                  const unlocked =
                    user?.role === "admin" || (user?.subjects ?? ["9709"]).includes(codeStr);
                  const pending = (user?.subjectRequests ?? []).some(
                    (r) => r.code === codeStr && r.status === "pending",
                  );
                  return (
                    <div
                      key={subj.code}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div>
                        <div className="text-sm font-medium text-ink">
                          {subj.name}{" "}
                          <span className="font-display text-xs text-graphite">{subj.code}</span>
                        </div>
                        <div className="text-xs text-graphite">
                          {subj.papers.map((p) => p.shortName).join(" · ")}
                        </div>
                      </div>
                      {unlocked ? (
                        <span className="rounded border border-line bg-paper px-2.5 py-1 text-xs font-medium text-ink">
                          Active
                        </span>
                      ) : pending ? (
                        <span className="rounded border border-ember px-2.5 py-1 text-xs font-medium text-ember">
                          Pending admin approval
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={reqBusyCode === codeStr}
                          onClick={() => void handleRequestSubject(codeStr, subj.name)}
                          className="cursor-pointer rounded-lg border border-cobalt bg-transparent px-3 py-1.5 text-xs font-semibold text-cobalt transition-colors hover:bg-tint disabled:opacity-50"
                        >
                          {reqBusyCode === codeStr ? "Requesting…" : "Request access"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section id="exam-session">
              <h2 className="mb-1 font-display text-[19px] font-semibold">Exam series</h2>
              <p className="mb-3.5 text-sm text-graphite">
                {session === "Not sure yet" || session === "Not set"
                  ? "Balanced topic weighting active."
                  : `Target exam series: ${session}.`}
              </p>
              <div className="flex flex-wrap gap-2">
                {SESSIONS.map((name) => {
                  const on = session === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => handleSelectSession(name)}
                      className="cursor-pointer rounded-lg px-4 py-3 font-body text-sm transition-colors hover:border-graphite"
                      style={{ border: `1px solid ${on ? "var(--color-ink)" : "var(--color-line)"}`, background: on ? "var(--color-ink)" : "transparent", color: on ? "var(--color-paper)" : "var(--color-ink)", fontWeight: on ? 600 : 500 }}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </section>

            <section id="appearance">
              <h2 className="mb-1 font-display text-[19px] font-semibold">Appearance</h2>
              <p className="mb-3.5 text-sm text-graphite">Theme applies across the app on this device.</p>
              <div className="inline-flex overflow-hidden rounded-lg border border-line">
                {(
                  [
                    { value: "light", name: "Light" },
                    { value: "dark", name: "Dark" },
                    { value: "system", name: "System" },
                  ] as const
                ).map((t: { value: ThemePreference; name: string }) => {
                  const on = preference === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => {
                        setPreference(t.value);
                        flashSaved();
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 border-r border-line px-[18px] py-2.5 font-body text-sm font-medium transition-colors last:border-r-0"
                      style={{
                        background: on ? "var(--color-ink)" : "transparent",
                        color: on ? "var(--color-paper)" : "var(--color-ink)",
                      }}
                    >
                      {t.value === "light" ? (
                        <Sun className="h-4 w-4" />
                      ) : t.value === "dark" ? (
                        <Moon className="h-4 w-4" />
                      ) : (
                        <Monitor className="h-4 w-4" />
                      )}
                      <span>{t.name}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2.5 text-[13px] text-graphite">
                Scanned past-paper sheets stay on a softened paper card in dark mode so diagrams and equations stay crisp.
              </p>
            </section>

            <section id="account">
              <h2 className="mb-1 font-display text-[19px] font-semibold">Account</h2>
              <p className="mb-3.5 text-sm text-graphite">Signed in as {user?.email}.</p>

              <div className="mb-6.5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={pwState === "sending"}
                  onClick={handlePasswordReset}
                  className="cursor-pointer rounded-lg border border-line bg-transparent px-[18px] py-3 font-body text-[15px] font-medium text-ink hover:border-graphite disabled:opacity-50"
                >
                  {pwState === "sending" ? "Sending reset link…" : "Change password"}
                </button>
                <button type="button" onClick={handleSignOut} className="cursor-pointer rounded-lg border border-line bg-transparent px-[18px] py-3 font-body text-[15px] font-medium text-ink hover:border-graphite">
                  Sign out
                </button>
              </div>
              {pwState === "sent" && (
                <p className="-mt-4 mb-6.5 text-sm text-ember">Password reset email sent to {user?.email}. It expires in 15 minutes.</p>
              )}
              {pwState === "error" && pwError && (
                <p className="-mt-4 mb-6.5 text-sm text-ember">{pwError}</p>
              )}

              <div className="rounded-[10px] border border-line px-5 py-4.5">
                <h3 className="mb-1 font-display text-base font-semibold">Delete account</h3>
                <p className="mb-3.5 text-sm leading-[1.55] text-graphite">
                  Permanently removes account credentials, attempt history, and mastery records. This action cannot be reversed.
                </p>

                {deleteState === "idle" && (
                  <button
                    type="button"
                    onClick={() => setDeleteState("confirming")}
                    className="cursor-pointer rounded-lg border border-ember bg-transparent px-[18px] py-3 font-body text-[15px] font-semibold text-ember transition-colors hover:bg-[rgba(184,87,8,.08)]"
                  >
                    Delete account
                  </button>
                )}
                {(deleteState === "confirming" || deleteState === "deleting") && (
                  <div className="flex flex-col gap-3">
                    <input
                      type="password"
                      value={deleteConfirmInput}
                      onChange={(e) => setDeleteConfirmInput(e.target.value)}
                      placeholder="Current password (or email for Google accounts)"
                      autoComplete="current-password"
                      className="max-w-[380px] rounded-lg border border-line bg-surface px-3.5 py-2.5 font-body text-sm text-ink focus:border-ember focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
                      <button
                        type="button"
                        disabled={deleteState === "deleting" || !deleteConfirmInput.trim()}
                        onClick={handleDeleteAccount}
                        className="cursor-pointer rounded-lg border-none bg-ember px-[18px] py-3 font-body text-[15px] font-semibold text-cobalt-ink disabled:opacity-50"
                      >
                        {deleteState === "deleting" ? "Deleting…" : "Confirm deletion"}
                      </button>
                      <button
                        type="button"
                        disabled={deleteState === "deleting"}
                        onClick={() => {
                          setDeleteState("idle");
                          setDeleteConfirmInput("");
                          setDeleteError("");
                        }}
                        className="cursor-pointer rounded-lg border border-line bg-transparent px-[18px] py-3 font-body text-[15px] font-medium text-ink hover:border-graphite"
                      >
                        Cancel
                      </button>
                      <span className="text-sm text-graphite">Immediate and permanent.</span>
                    </div>
                  </div>
                )}
                {deleteError && <p className="mt-3 text-sm text-ember">{deleteError}</p>}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
