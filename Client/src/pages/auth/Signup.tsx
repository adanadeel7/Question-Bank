import { useState } from "react";
import { Link } from "react-router-dom";
import { AuthLayout } from "../../components/AuthLayout";
import { AuthForm } from "../../components/AuthForm";
import { useAuth } from "../../context/AuthContext";

const SETUP_STEPS = [
  { n: "01", title: "Email verification", body: "Confirm ownership of your email address via the verification link." },
  { n: "02", title: "Syllabus configuration", body: "Select target Cambridge A-Level subjects and exam series." },
  { n: "03", title: "Topic practice", body: "Filter past-paper questions by syllabus topic and score against official marking schemes." },
];

export function Signup() {
  const { register } = useAuth();
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  async function handleSubmit({ name, email, password }: { name: string; email: string; password: string }) {
    await register(name, email, password);
    setSubmittedEmail(email);
  }

  const asideSteps = (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-col gap-5">
        {SETUP_STEPS.map((n) => (
          <div key={n.n} className="grid grid-cols-[28px_minmax(0,1fr)] items-start gap-3">
            <span className="pt-0.5 font-display text-xs font-semibold text-cobalt [font-variant-numeric:tabular-nums]">
              {n.n}
            </span>
            <div>
              <div className="text-sm font-semibold text-ink">{n.title}</div>
              <p className="mt-0.5 text-xs leading-[1.55] text-graphite">{n.body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  if (submittedEmail) {
    return (
      <AuthLayout
        heading="Verify email address"
        subheading={`A verification link has been sent to ${submittedEmail}.`}
        footNote="Account data can be permanently deleted at any time from Settings."
        asideHeading="Account setup"
        asideBlurb="Complete verification to activate account access."
        asideContent={asideSteps}
      >
        <div className="rounded-xl border border-line bg-paper p-5">
          <p className="mb-4 text-sm leading-relaxed text-graphite">
            Open the verification link sent to <strong className="text-ink">{submittedEmail}</strong>, then proceed to sign in.
          </p>
          <Link
            to="/login"
            state={{ afterVerify: true }}
            className="inline-block w-full rounded-lg bg-cobalt px-6 py-3.5 text-center font-body text-[15px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press hover:no-underline"
          >
            Continue to sign in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      heading="Create account"
      subheading="Free access to Cambridge A-Level past papers, official marking schemes, and mastery tracking."
      footNote="Account data is used strictly for authentication and attempt tracking. Permanent deletion is available in Settings."
      asideHeading="Account setup"
      asideBlurb="Standard registration workflow."
      asideContent={asideSteps}
    >
      <AuthForm mode="signup" onSubmit={handleSubmit} />
      <p className="mt-5 text-sm text-graphite">
        Already registered?{" "}
        <Link to="/login" className="font-semibold text-cobalt hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
