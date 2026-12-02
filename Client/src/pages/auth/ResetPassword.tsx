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
      setError("Reset token is missing from the link.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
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
      setError(err instanceof Error ? err.message : "Could not reset password");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      heading="Reset your password"
      subheading="Choose a new password for your account."
      footNote="Reset links expire after 15 minutes."
      asideHeading="Security note"
      asideBlurb="Resetting your password signs you out of all active sessions on other devices."
    >
      {done ? (
        <div className="max-w-[420px]">
          <p className="mb-4 text-base text-ink">Your password has been updated. You can now sign in.</p>
          <Link
            to="/login"
            className="inline-block rounded-lg bg-cobalt px-6 py-3.5 text-base font-semibold text-cobalt-ink hover:bg-cobalt-press hover:no-underline"
          >
            Go to login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="max-w-[420px]">
          <label className="mb-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-graphite">New password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              className="w-full rounded-lg border border-line bg-surface px-[14px] py-[13px] font-body text-base text-ink focus:border-cobalt focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-cobalt"
            />
          </label>
          <label className="mb-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-graphite">Confirm password</span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat your new password"
              autoComplete="new-password"
              className="w-full rounded-lg border border-line bg-surface px-[14px] py-[13px] font-body text-base text-ink focus:border-cobalt focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-cobalt"
            />
          </label>
          {error && <p className="mb-3 text-sm text-ember">{error}</p>}
          <button
            type="submit"
            disabled={submitting || !password || !confirm}
            className="w-full cursor-pointer rounded-lg border-none bg-cobalt px-5 py-4 font-body text-[17px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Updating…" : "Update password"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
