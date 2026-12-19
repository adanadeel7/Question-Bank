import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export function GoogleCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { completeGoogleLogin } = useAuth();
  const [error, setError] = useState("");
  const exchangedRef = useRef(false);

  useEffect(() => {
    if (exchangedRef.current) return;
    exchangedRef.current = true;

    const code = params.get("code");
    const nextRaw = params.get("next") || "/dashboard";
    const safeNext =
      nextRaw.startsWith("/") && !nextRaw.startsWith("//") && !nextRaw.startsWith("/\\")
        ? nextRaw
        : "/dashboard";

    if (!code) {
      setError("Missing Google sign-in code. Please try logging in again.");
      return;
    }

    completeGoogleLogin(code)
      .then(() => {
        navigate(safeNext, { replace: true });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not complete Google sign-in.");
      });
  }, [params, completeGoogleLogin, navigate]);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper px-6 text-center font-body text-ink">
        <p className="max-w-[42ch] text-base text-ember">{error}</p>
        <Link
          to="/login"
          className="rounded-lg bg-cobalt px-6 py-3 text-sm font-semibold text-cobalt-ink hover:bg-cobalt-press hover:no-underline"
        >
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper font-body text-graphite">
      Signing you in with Google…
    </div>
  );
}
