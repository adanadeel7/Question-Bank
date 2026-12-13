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
      subject: `${subj.name} ${subj.code}`,
      count: catalog === null ? "…" : count > 0 ? count.toLocaleString("en-GB") : "Ready",
    };
  });

  return (
    <AuthLayout
      heading="Back to it."
      subheading="Sign in to pick up your drill and track your mastery."
      footNote="Need a fresh verification link or password reset? Use the options above."
      asideHeading="What is in the bank"
      asideBlurb={
        catalog === null
          ? "Loading live past-paper question counts…"
          : `${totalCount.toLocaleString("en-GB")} reviewed past-paper questions across ${SYLLABUS_SUBJECTS.length} Cambridge A-Level subjects.`
      }
      asideContent={
        <div className="border-t border-line">
          {subjects.map((c) => (
            <div
              key={c.subject}
              className="flex items-baseline justify-between gap-[14px] border-b border-line py-3"
            >
              <span className="min-w-0 text-[15px]">{c.subject}</span>
              <span className="font-display text-[15px] font-semibold [font-variant-numeric:tabular-nums]">
                {c.count}
              </span>
            </div>
          ))}
        </div>
      }
    >
      {oauthError && (
        <p className="mb-4 max-w-[420px] rounded-lg border border-ember bg-[rgba(184,87,8,.07)] px-3.5 py-2.5 text-sm text-ember">
          {oauthError}
        </p>
      )}
      <AuthForm mode="login" onSubmit={handleSubmit} />
      <p className="mt-[18px] text-[15px] text-graphite">
        No account yet?{" "}
        <Link to="/signup" className="font-semibold text-cobalt hover:underline">
          Create one
        </Link>
      </p>
    </AuthLayout>
  );
}
