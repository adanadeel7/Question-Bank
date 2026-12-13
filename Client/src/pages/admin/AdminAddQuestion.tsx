import { useState } from "react";
import { Link } from "react-router-dom";
import { createQuestionRequest } from "../../lib/api";
import { SYLLABUS_SUBJECTS, getPaper, getSubject, topicLabel } from "../../lib/syllabus";
import { ImageField } from "../../components/admin/ImageCropField";

const SESSIONS = ["May/June", "Oct/Nov", "Feb/Mar"];
const VARIANTS = ["1", "2", "3"];
const YEARS = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

export function AdminAddQuestion() {
  const [subjectCode, setSubjectCode] = useState(9709);
  const [paperNum, setPaperNum] = useState(1);
  const currentSubject = getSubject(subjectCode);
  const currentPaper = getPaper(subjectCode, paperNum);

  const [session, setSession] = useState(SESSIONS[0]);
  const [variant, setVariant] = useState(VARIANTS[0]);
  const [year, setYear] = useState(YEARS[YEARS.length - 1]);
  const [questionNumber, setQuestionNumber] = useState("");
  const [marks, setMarks] = useState("");
  const [questionType, setQuestionType] = useState<"structured" | "mcq">("structured");
  const [correctOption, setCorrectOption] = useState<"A" | "B" | "C" | "D">("A");
  const [topic, setTopic] = useState(currentPaper.topics[0].value);
  const [text, setText] = useState("");
  const [contentFile, setContentFile] = useState<File | null>(null);
  const [schemeFile, setSchemeFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [justAdded, setJustAdded] = useState<{ questionNumber: string; topic: string } | null>(null);

  function syncTypeForPaper(code: number, pNum: number) {
    const isMcqPaper = pNum === 1 && (code === 9701 || code === 9702);
    setQuestionType(isMcqPaper ? "mcq" : "structured");
    if (isMcqPaper) setMarks("1");
  }

  function handleSubjectChange(nextCode: number) {
    const subj = getSubject(nextCode);
    const firstPaper = subj.papers[0];
    setSubjectCode(nextCode);
    setPaperNum(firstPaper.paper);
    setTopic(firstPaper.topics[0].value);
    syncTypeForPaper(nextCode, firstPaper.paper);
  }

  function handlePaperChange(nextPaper: number) {
    const p = getPaper(subjectCode, nextPaper);
    setPaperNum(nextPaper);
    setTopic(p.topics[0].value);
    syncTypeForPaper(subjectCode, nextPaper);
  }

  const valid =
    questionNumber.trim() !== "" &&
    marks.trim() !== "" &&
    text.trim() !== "" &&
    Boolean(contentFile) &&
    (questionType === "mcq" || Boolean(schemeFile));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || submitting) return;

    setSubmitting(true);
    setError("");
    setJustAdded(null);

    const formData = new FormData();
    formData.set("subject", currentSubject.name);
    formData.set("code", String(currentSubject.code));
    formData.set("paper", String(paperNum));
    formData.set("variant", variant);
    formData.set("session", session);
    formData.set("year", String(year));
    formData.set("question_number", questionNumber);
    formData.set("marks", marks);
    formData.set("questionType", questionType);
    if (questionType === "mcq") formData.set("correctOption", correctOption);
    formData.set("topic", topic);
    formData.set("text", text);
    formData.set("content", contentFile!);
    if (schemeFile) formData.set("marking_scheme", schemeFile);

    try {
      await createQuestionRequest(formData);
      setJustAdded({ questionNumber, topic: topicLabel(topic) });
      setQuestionNumber("");
      setMarks("");
      setText("");
      setContentFile(null);
      setSchemeFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the question");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-admin-paper font-body text-[14px] text-admin-ink">
      <header className="flex flex-wrap items-center gap-5 bg-admin-ink px-5 py-2.5 text-[#E8EBEF]">
        <span className="font-display text-sm font-semibold">Questionbank admin</span>
        <nav className="flex gap-4">
          <Link to="/admin" className="text-[13px] font-medium text-[#9AA4B0] hover:text-white hover:no-underline">Overview</Link>
          <Link to="/admin/queue" className="text-[13px] font-medium text-[#9AA4B0] hover:text-white hover:no-underline">Ingestion review</Link>
          <span className="text-[13px] font-semibold text-white">Add question</span>
          <Link to="/admin/questions/all" className="text-[13px] font-medium text-[#9AA4B0] hover:text-white hover:no-underline">All questions</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-[760px] px-5 py-8">
        <h1 className="mb-1 font-display text-2xl font-semibold">Add a question</h1>
        <p className="mb-6 text-[13px] text-admin-graphite">
          Uploaded questions land in the Ingestion review queue as drafts until you approve them.
        </p>

        {justAdded && (
          <div className="mb-5 border border-admin-line bg-surface px-4 py-3 text-sm">
            <span className="font-semibold text-admin-ink">Added</span> — Question {justAdded.questionNumber} ({justAdded.topic}). Form is reset, ready for the next one.
          </div>
        )}
        {error && (
          <div className="mb-5 border border-ember bg-[rgba(184,87,8,.07)] px-4 py-3 text-sm text-ember">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5 border border-admin-line bg-surface p-5">
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Subject</span>
              <select
                value={subjectCode}
                onChange={(e) => handleSubjectChange(Number(e.target.value))}
                className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-medium"
              >
                {SYLLABUS_SUBJECTS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Component</span>
              <select
                value={paperNum}
                onChange={(e) => handlePaperChange(Number(e.target.value))}
                className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-medium"
              >
                {currentSubject.papers.map((p) => (
                  <option key={p.paper} value={p.paper}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Session</span>
              <select value={session} onChange={(e) => setSession(e.target.value)} className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-medium">
                {SESSIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Variant</span>
              <select value={variant} onChange={(e) => setVariant(e.target.value)} className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-medium">
                {VARIANTS.map((v) => <option key={v} value={v}>Variant {v}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Year</span>
              <select value={year} onChange={(e) => setYear(parseInt(e.target.value, 10))} className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-medium">
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Question number</span>
              <input
                type="number" min={1} value={questionNumber}
                onChange={(e) => setQuestionNumber(e.target.value)}
                className="w-full border border-admin-line bg-white px-2.5 py-2 text-sm font-medium [font-variant-numeric:tabular-nums]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Marks</span>
              <input
                type="number" min={1}
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                className="w-full border border-admin-line bg-white px-2.5 py-2 text-sm font-medium [font-variant-numeric:tabular-nums]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Question format</span>
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value as "structured" | "mcq")}
                className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-medium"
              >
                <option value="structured">Structured (with mark scheme image)</option>
                <option value="mcq">Multiple Choice (A / B / C / D)</option>
              </select>
            </label>
            {questionType === "mcq" && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-admin-graphite">Correct answer</span>
                <select
                  value={correctOption}
                  onChange={(e) => setCorrectOption(e.target.value as "A" | "B" | "C" | "D")}
                  className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-semibold"
                >
                  {(["A", "B", "C", "D"] as const).map((opt) => (
                    <option key={opt} value={opt}>
                      Option {opt}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-admin-graphite">Topic</span>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-medium">
              {currentPaper.topics.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-admin-graphite">Extracted text</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              placeholder="Type out the question text — used for search and tagging."
              className="w-full border border-admin-line bg-white px-2.5 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <ImageField label="Question crop" file={contentFile} onChange={setContentFile} />
            <ImageField label="Marking scheme crop" file={schemeFile} onChange={setSchemeFile} />
          </div>

          <button
            type="submit"
            disabled={!valid || submitting}
            className="cursor-pointer self-start border-none px-6 py-3 font-body text-sm font-semibold text-cobalt-ink transition-colors disabled:cursor-not-allowed"
            style={{ background: valid && !submitting ? "var(--color-cobalt)" : "var(--color-admin-graphite)", opacity: valid && !submitting ? 1 : 0.5 }}
          >
            {submitting ? "Uploading…" : "Add question"}
          </button>
        </form>
      </main>
    </div>
  );
}
