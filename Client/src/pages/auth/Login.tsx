import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AuthLayout } from "../../components/AuthLayout";
import { AuthForm } from "../../components/AuthForm";
import { useAuth } from "../../context/AuthContext";
import { getPublicCatalogRequest } from "../../lib/api";

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const oauthError = searchParams.get("error");
  const [mathCount, setMathCount] = useState<number | null>(null);

  useEffect(() => {
    getPublicCatalogRequest()
      .then((data) => setMathCount(data.totalQuestions))
      .catch(() => setMathCount(0));
  }, []);

  async function handleSubmit({ email, password }: { email: string; password: string }) {
    await login(email, password);
    const afterVerify = (location.state as { afterVerify?: boolean } | null)?.afterVerify;
    navigate(afterVerify ? "/onboarding" : "/dashboard");
  }

  const subjects = [
    {
      subject: "Mathematics 9709",
      count: mathCount === null ? "…" : mathCount.toLocaleString("en-GB"),
    },
    { subject: "Physics 9702", count: "In review" },
    { subject: "Chemistry 9701", count: "In review" },
  ];

  return (
    <AuthLayout
      heading="Back to it."
      subheading="Sign in to pick up your drill and track your mastery."
      footNote="Need a fresh verification link or password reset? Use the options above."
      asideHeading="What is in the bank"
      asideBlurb={
        mathCount === null
          ? "Loading live past-paper question counts…"
          : `${mathCount.toLocaleString("en-GB")} reviewed past-paper questions, each cropped from a real paper with its marking scheme attached.`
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
