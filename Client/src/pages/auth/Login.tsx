import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AuthLayout } from "../../components/AuthLayout";
import { AuthForm } from "../../components/AuthForm";
import { useAuth } from "../../context/AuthContext";
import { getPublicCatalogRequest, type PublicCatalogResponse } from "../../lib/api";
import { SYLLABUS_SUBJECTS } from "../../lib/syllabus";

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const oauthError = searchParams.get("error");
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);

  useEffect(() => {
    getPublicCatalogRequest()
      .then((data) => setCatalog(data))
      .catch(() => setCatalog({ totalQuestions: 0, topics: [], sampleQuestion: null }));
  }, []);

  async function handleSubmit({ email, password }: { email: string; password: string }) {
    await login(email, password);
    const afterVerify = (location.state as { afterVerify?: boolean } | null)?.afterVerify;
    navigate(afterVerify ? "/onboarding" : "/dashboard");
  }

  const totalCount = catalog?.totalQuestions ?? 0;
  const subjects = SYLLABUS_SUBJECTS.map((subj) => {
    const live = catalog?.subjects?.find((s) => s.code === subj.code);
    const count = live?.count ?? 0;
    return {
      code: subj.code,
      name: subj.name,
      papers: subj.papers.map((p) => `P${p.paper}`).join(", "),
      count: catalog === null ? "…" : count > 0 ? count.toLocaleString("en-GB") : "0",
    };
  });

  return (
    <AuthLayout
      heading="Sign in"
      subheading="Access past-paper practice sessions, marking schemes, and topic analytics."
      footNote="Use Forgot password above to reset credentials or resend an email verification link."
      asideHeading="Bank coverage"
      asideBlurb={
        catalog === null
          ? "Loading catalog counts…"
          : `${totalCount.toLocaleString("en-GB")} reviewed questions indexed across ${SYLLABUS_SUBJECTS.length} Cambridge A-Level subjects.`
      }
      asideContent={
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] border-b border-line bg-paper px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-graphite">
            <span>Subject</span>
            <span>Questions</span>
          </div>
          {subjects.map((c) => (
            <div
              key={c.code}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-ink">
                  {c.name} <span className="text-graphite">{c.code}</span>
                </div>
                <div className="text-xs text-graphite">{c.papers}</div>
              </div>
              <span className="font-display text-sm font-semibold text-ink [font-variant-numeric:tabular-nums]">
                {c.count}
              </span>
            </div>
          ))}
        </div>
      }
    >
      {oauthError && (
        <p className="mb-4 rounded-lg border border-ember/40 bg-[rgba(184,87,8,.07)] px-3.5 py-2.5 text-sm text-ember">
          {oauthError}
        </p>
      )}
      <AuthForm mode="login" onSubmit={handleSubmit} />
      <p className="mt-5 text-sm text-graphite">
        No account?{" "}
        <Link to="/signup" className="font-semibold text-cobalt hover:underline">
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
}
