import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthLayout } from "../../components/AuthLayout";
import { useAuth } from "../../context/AuthContext";
import { getPublicCatalogRequest, type PublicCatalogResponse } from "../../lib/api";
import { SYLLABUS_SUBJECTS } from "../../lib/syllabus";

const SESSIONS = [
  { name: "May/June 2026", detail: "The main session. Most students sit this one." },
  { name: "Oct/Nov 2026", detail: "The November series." },
  { name: "Feb/Mar 2026", detail: "India and a few other centres only." },
  { name: "Not sure yet", detail: "We will drill everything evenly until you decide." },
];

type Step = "subjects" | "session" | "done";

export function Onboarding() {
  const navigate = useNavigate();
  const { user, updateProfile } = useAuth();
  const [step, setStep] = useState<Step>("subjects");
  const [subjects, setSubjects] = useState<string[]>(user?.subjects?.length ? user.subjects : ["9709"]);
  const [session, setSession] = useState<string | null>(user?.examSession ?? null);
  const [catalog, setCatalog] = useState<PublicCatalogResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getPublicCatalogRequest()
      .then((data) => setCatalog(data))
      .catch(() => setCatalog({ totalQuestions: 0, topics: [], sampleQuestion: null }));
  }, []);

  const subjectList = SYLLABUS_SUBJECTS.map((subj) => {
    const live = catalog?.subjects?.find((s) => s.code === subj.code);
    const count = live?.count ?? 0;
    const papersStr = subj.papers.map((p) => `P${p.paper}`).join(", ");
    return {
      code: String(subj.code),
      name: `${subj.name} ${subj.code}`,
      detail:
        catalog === null
          ? "Loading live count…"
          : count > 0
            ? `${count.toLocaleString("en-GB")} reviewed questions (${papersStr})`
            : `Components ${papersStr} — questions being added`,
      count,
      available: true,
    };
  });

  function toggleSubject(code: string) {
    setSubjects((prev) => (prev.includes(code) ? prev.filter((s) => s !== code) : [...prev, code]));
  }

  const totalQuestions = subjects.reduce(
    (sum, code) => sum + (subjectList.find((s) => s.code === code)?.count ?? 0),
    0,
  );

  async function handleSavePreferences() {
    if (!session || saving) return;
    setSaving(true);
    setError("");
    try {
      await updateProfile({
        subjects,
        examSession: session,
        onboardingCompleted: true,
      });
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save preferences");
    } finally {
      setSaving(false);
    }
  }

  if (step === "subjects") {
    return (
      <AuthLayout
        stepLabel="Step 1 of 2"
        heading="Which subjects are you sitting?"
        subheading="Pick the ones you want to practise. You can change this later in settings."
        footNote="You can change your subjects and exam session at any time in settings."
        asideHeading="Why we ask"
        asideBlurb="Your subjects decide which question bank we draw from, and nothing else. No email about any of it."
      >
        <div className="grid max-w-[620px] grid-cols-2 gap-[10px] max-[940px]:grid-cols-1">
          {subjectList.map((s) => {
            const on = subjects.includes(s.code);
            return (
              <label
                key={s.code}
                className={`flex items-start gap-3 rounded-[10px] border px-4 py-[15px] transition-colors ${
                  s.available ? "cursor-pointer hover:border-graphite" : "cursor-not-allowed opacity-55"
                }`}
                style={{
                  borderColor: on ? "var(--color-cobalt)" : "var(--color-line)",
                  background: on ? "var(--color-tint)" : "var(--color-surface)",
                }}
              >
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!s.available}
                  onChange={() => toggleSubject(s.code)}
                  className="mt-0.5 h-[17px] w-[17px] cursor-pointer accent-cobalt disabled:cursor-not-allowed"
                />
                <span className="min-w-0">
                  <span className="block text-base font-semibold">{s.name}</span>
                  <span className="mt-[3px] block text-sm text-graphite">{s.detail}</span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="mb-[26px] mt-4 text-sm text-graphite">
          {subjects.length
            ? `${subjects.length} ${subjects.length === 1 ? "subject" : "subjects"} selected, ${totalQuestions.toLocaleString(
                "en-GB",
              )} reviewed questions available.`
            : "Pick at least one subject to carry on."}
        </p>
        <button
          type="button"
          disabled={!subjects.length}
          onClick={() => setStep("session")}
          className="cursor-pointer rounded-lg border-none px-7 py-4 font-body text-[17px] font-semibold text-cobalt-ink transition-colors duration-150 active:translate-y-px disabled:cursor-not-allowed"
          style={{
            background: subjects.length ? "var(--color-cobalt)" : "var(--color-graphite)",
            opacity: subjects.length ? 1 : 0.45,
          }}
        >
          Next, your exam session
        </button>
      </AuthLayout>
    );
  }

  if (step === "session") {
    return (
      <AuthLayout
        stepLabel="Step 2 of 2"
        heading="When do you sit them?"
        subheading="This sets your pace. Nothing here is locked in — you can move it in settings."
        footNote="You can change your subjects and exam session at any time in settings."
        asideHeading="Why we ask"
        asideBlurb="Your session sets the pace. A May/June candidate gets pushed harder on weak topics closer to exam season."
      >
        <div className="grid max-w-[620px] grid-cols-2 gap-[10px] max-[600px]:grid-cols-1">
          {SESSIONS.map((s) => {
            const on = session === s.name;
            return (
              <button
                key={s.name}
                type="button"
                onClick={() => setSession(s.name)}
                className="cursor-pointer rounded-[10px] border px-4 py-4 text-left font-body transition-colors hover:border-graphite focus-visible:outline focus-visible:outline-2 focus-visible:outline-cobalt"
                style={{
                  borderColor: on ? "var(--color-cobalt)" : "var(--color-line)",
                  background: on ? "var(--color-tint)" : "var(--color-surface)",
                }}
              >
                <span className="block font-display text-lg font-semibold">{s.name}</span>
                <span className="mt-1 block text-sm text-graphite">{s.detail}</span>
              </button>
            );
          })}
        </div>
        {error && <p className="mt-3 text-sm text-ember">{error}</p>}
        <p className="mb-[26px] mt-4 text-sm text-graphite">
          {session
            ? session === "Not sure yet"
              ? "We will spread practice across every topic until you set a session."
              : `Targeting ${session}. You can adjust this anytime in settings.`
            : "Pick a session to carry on."}
        </p>
        <div className="flex flex-wrap gap-[10px]">
          <button
            type="button"
            disabled={!session || saving}
            onClick={handleSavePreferences}
            className="cursor-pointer rounded-lg border-none px-7 py-4 font-body text-[17px] font-semibold text-cobalt-ink transition-colors duration-150 active:translate-y-px disabled:cursor-not-allowed"
            style={{
              background: session && !saving ? "var(--color-cobalt)" : "var(--color-graphite)",
              opacity: session && !saving ? 1 : 0.45,
            }}
          >
            {saving ? "Saving…" : "Save and continue"}
          </button>
          <button
            type="button"
            onClick={() => setStep("subjects")}
            className="cursor-pointer rounded-lg border border-line bg-transparent px-[22px] py-[15px] font-body text-base font-medium text-ink hover:border-graphite focus-visible:outline focus-visible:outline-2 focus-visible:outline-cobalt"
          >
            Back
          </button>
        </div>
      </AuthLayout>
    );
  }

  const drillSize = Math.min(8, totalQuestions);

  return (
    <AuthLayout
      heading="That is everything."
      subheading="Your first drill is built from the topics you have not attempted yet."
      footNote="You can change any of this later from settings."
      asideHeading="What we set up"
      asideBlurb="Saved to your account. You can change any of this later from settings."
    >
      <div className="max-w-[520px] border-t-2 border-ink pt-4">
        {[
          {
            label: "Subjects",
            value: subjects
              .map((code) => subjectList.find((s) => s.code === code)?.name ?? code)
              .join(", "),
          },
          { label: "Exam session", value: session || "Not set" },
          { label: "Questions available to you", value: totalQuestions.toLocaleString("en-GB") },
          {
            label: "First drill",
            value: drillSize > 0 ? `Up to ${drillSize} questions` : "Add reviewed questions to begin",
          },
        ].map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-4 border-b border-line py-3"
          >
            <span className="text-sm text-graphite">{row.label}</span>
            <span className="text-right text-base font-medium [font-variant-numeric:tabular-nums]">
              {row.value}
            </span>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => navigate("/dashboard")}
        className="mt-[26px] cursor-pointer rounded-lg border-none bg-cobalt px-7 py-4 font-body text-[17px] font-semibold text-cobalt-ink transition-colors hover:bg-cobalt-press active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-cobalt"
      >
        Go to my dashboard
      </button>
    </AuthLayout>
  );
}
