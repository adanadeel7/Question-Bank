import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthLayout } from "../../components/AuthLayout";
import { verifyEmailRequest } from "../../lib/api";

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"pending" | "success" | "error">("pending");
  const [message, setMessage] = useState("Verifying email address…");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Verification token missing.");
      return;
    }

    verifyEmailRequest(token)
      .then((data) => {
        setStatus("success");
        setMessage(data.message);
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "Verification link is invalid or expired.");
      });
  }, [token]);

  return (
    <AuthLayout
      heading={
        status === "success"
          ? "Email verified"
          : status === "error"
            ? "Verification failed"
            : "Verifying email"
      }
      subheading={message}
      footNote="Verification links expire after 24 hours. Request a new link from the sign-in screen if needed."
      asideHeading="Next step"
      asideBlurb="Sign in after verification to configure subjects and exam session."
    >
      {status === "success" && (
        <Link
          to="/login"
          state={{ afterVerify: true }}
          className="inline-block rounded-lg bg-cobalt px-6 py-3.5 font-body text-[15px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press hover:no-underline"
        >
          Sign in
        </Link>
      )}
      {status === "error" && (
        <Link to="/login" className="text-sm font-semibold text-cobalt hover:underline">
          Return to sign in
        </Link>
      )}
    </AuthLayout>
  );
}
