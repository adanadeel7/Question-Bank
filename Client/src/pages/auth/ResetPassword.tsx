import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthLayout } from "../../components/AuthLayout";
import { resetPasswordRequest } from "../../lib/api";

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      setError("Reset token missing.");
      return;
    }
    if (password.length < 8) {
      setError("Minimum password length is 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await resetPasswordRequest({ token, password });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      heading="Reset password"
      subheading="Set a new password for this account."
      footNote="Reset links expire after 15 minutes."
      asideHeading="Session invalidation"
      asideBlurb="Updating the password revokes all active sessions across devices."
    >
      {done ? (
        <div className="w-full">
          <p className="mb-4 text-sm text-ink">Password updated. Sign in with the new credentials.</p>
          <Link
            to="/login"
            className="inline-block rounded-lg bg-cobalt px-6 py-3.5 text-[15px] font-semibold text-cobalt-ink hover:bg-cobalt-press hover:no-underline"
          >
            Sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="w-full space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-graphite">
              New password
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 font-body text-[15px] text-ink focus:border-cobalt focus:bg-surface focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-graphite">
              Confirm password
            </span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Re-enter password"
              autoComplete="new-password"
              className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 font-body text-[15px] text-ink focus:border-cobalt focus:bg-surface focus:outline-none"
            />
          </label>
          {error && (
            <p className="rounded-lg border border-ember/40 bg-[rgba(184,87,8,.07)] px-3.5 py-2.5 text-sm text-ember">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting || !password || !confirm}
            className="w-full cursor-pointer rounded-lg border-none bg-cobalt px-5 py-3.5 font-body text-[15px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Updating…" : "Update password"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
