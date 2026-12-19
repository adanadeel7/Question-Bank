import { useState, type FormEvent } from "react";
import { forgotPasswordRequest, resendVerificationRequest } from "../lib/api";

interface AuthFormProps {
  mode: "login" | "signup";
  onSubmit: (values: { name: string; email: string; password: string }) => Promise<void>;
}

export function AuthForm({ mode, onSubmit }: AuthFormProps) {
  const isLogin = mode === "login";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const filled =
    email.includes("@") &&
    password.length > 0 &&
    (isLogin || name.trim().length >= 3);

  const passwordValid = password.length >= 8;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!filled || submitting) return;

    if (!isLogin && !passwordValid) {
      setError(`Minimum password length is 8 characters (${password.length}/8).`);
      return;
    }

    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await onSubmit({ name: name.trim(), email: email.trim(), password });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotPassword() {
    if (!email.includes("@")) {
      setError("Enter a valid email address before requesting a reset link.");
      return;
    }
    setResetBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await forgotPasswordRequest(email.trim());
      setNotice(res.message);
      setShowReset(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send password reset link");
    } finally {
      setResetBusy(false);
    }
  }

  async function handleResendVerification() {
    if (!email.includes("@")) {
      setError("Enter a valid email address to resend verification.");
      return;
    }
    setResetBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await resendVerificationRequest(email.trim());
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resend verification email");
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => {
          window.location.href = `${import.meta.env.VITE_API_URL}/auth/google`;
        }}
        className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-line bg-paper px-4 py-3 font-body text-sm font-semibold text-ink transition-colors hover:border-graphite hover:bg-tint focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.4-.2-2H12v3.9h6c-.1 1-.8 2.5-2.2 3.5l3.4 2.6c2-1.9 3.3-4.6 3.3-8Z" />
          <path fill="#34A853" d="M12 23c2.9 0 5.3-1 7-2.6l-3.4-2.6c-.9.6-2.1 1-3.6 1a6.3 6.3 0 0 1-6-4.3l-3.5 2.7A10.9 10.9 0 0 0 12 23Z" />
          <path fill="#FBBC05" d="M6 14.5a6.5 6.5 0 0 1 0-4.2L2.5 7.6a10.9 10.9 0 0 0 0 9.6L6 14.5Z" />
          <path fill="#EA4335" d="M12 5.5c1.6 0 3 .6 4.1 1.6l3-3A10.6 10.6 0 0 0 12 1a10.9 10.9 0 0 0-9.5 5.6L6 9.3A6.3 6.3 0 0 1 12 5.5Z" />
        </svg>
        Continue with Google
      </button>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs font-medium uppercase tracking-wider text-graphite">
          or email
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {!isLogin && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-graphite">
              Full name
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              autoComplete="name"
              className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 font-body text-[15px] text-ink transition-colors focus:border-cobalt focus:bg-surface focus:outline-none"
            />
          </label>
        )}

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-graphite">
            Email address
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@domain.com"
            autoComplete="email"
            className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 font-body text-[15px] text-ink transition-colors focus:border-cobalt focus:bg-surface focus:outline-none"
          />
        </label>

        <div className="block">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="auth-password"
              className="text-xs font-semibold uppercase tracking-wide text-graphite"
            >
              Password
            </label>
            {isLogin && (
              <button
                type="button"
                onClick={() => setShowReset((v) => !v)}
                className="cursor-pointer border-none bg-transparent p-0 font-body text-xs font-medium text-cobalt hover:underline"
              >
                {showReset ? "Hide reset" : "Forgot password?"}
              </button>
            )}
          </div>
          <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isLogin ? "Enter password" : "Minimum 8 characters"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              className={`w-full rounded-lg border bg-paper py-2.5 pl-3.5 pr-16 font-body text-[15px] text-ink transition-colors focus:bg-surface focus:outline-none ${
                error ? "border-ember" : "border-line focus:border-cobalt"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded px-2 py-1 text-xs font-medium text-graphite hover:text-ink"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {!isLogin && (
            <div className="mt-1.5 flex items-center justify-between text-xs text-graphite">
              <span>Minimum 8 characters</span>
              <span
                className="[font-variant-numeric:tabular-nums]"
                style={{ color: password.length === 0 ? "var(--color-graphite)" : passwordValid ? "#15803d" : "var(--color-ember)" }}
              >
                {password.length}/8
              </span>
            </div>
          )}
        </div>

        {isLogin && showReset && (
          <div className="rounded-lg border border-line bg-tint p-3.5 text-sm">
            <p className="mb-2.5 text-xs leading-relaxed text-graphite">
              Send a 15-minute password reset link to <strong className="text-ink">{email || "the email address above"}</strong>.
            </p>
            <button
              type="button"
              disabled={resetBusy}
              onClick={handleForgotPassword}
              className="cursor-pointer rounded-md border-none bg-ink px-3.5 py-2 font-body text-xs font-semibold text-paper disabled:opacity-50"
            >
              {resetBusy ? "Sending…" : "Send reset link"}
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-ember/40 bg-[rgba(184,87,8,.07)] px-3.5 py-2.5 text-sm leading-[1.45] text-ember">
            <p>{error}</p>
            {isLogin && error.toLowerCase().includes("verify") && (
              <button
                type="button"
                disabled={resetBusy}
                onClick={handleResendVerification}
                className="mt-1.5 cursor-pointer border-none bg-transparent p-0 font-body text-xs font-semibold text-cobalt hover:underline"
              >
                {resetBusy ? "Sending…" : "Resend verification email"}
              </button>
            )}
          </div>
        )}

        {notice && (
          <div className="rounded-lg border border-cobalt/30 bg-tint px-3.5 py-2.5 text-sm leading-[1.45] text-cobalt">
            {notice}
          </div>
        )}

        <button
          type="submit"
          disabled={!filled || submitting}
          className="w-full cursor-pointer rounded-lg border-none px-5 py-3.5 font-body text-[15px] font-semibold text-cobalt-ink transition-colors duration-150 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-cobalt disabled:cursor-not-allowed"
          style={{
            background: filled && !submitting ? "var(--color-cobalt)" : "var(--color-graphite)",
            opacity: filled && !submitting ? 1 : 0.45,
          }}
        >
          {submitting ? "Processing…" : isLogin ? "Sign in" : "Create account"}
        </button>
      </form>
    </div>
  );
}
