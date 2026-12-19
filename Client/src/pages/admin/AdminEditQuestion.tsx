import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import {
  getAdminQuestionByIdRequest,
  getMarkingSchemeRequest,
  updateQuestionRequest,
  type ApiQuestion,
  type McqOption,
} from "../../lib/api";
import { SYLLABUS_SUBJECTS, getPaper, getSubject } from "../../lib/syllabus";
import { ImageField } from "../../components/admin/ImageCropField";
import { AdminHeader } from "../../components/admin/AdminHeader";

const SESSIONS = ["May/June", "Oct/Nov", "Feb/Mar"];
const VARIANTS = ["1", "2", "3"];
const YEARS = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
const MCQ_OPTS: McqOption[] = ["A", "B", "C", "D"];

export function AdminEditQuestion() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const initialQuestion = (location.state as { question?: ApiQuestion } | null)?.question ?? null;

  const [question, setQuestion] = useState<ApiQuestion | null>(initialQuestion);
  const [loadingQuestion, setLoadingQuestion] = useState(!initialQuestion && Boolean(id));
  const [subjectCode, setSubjectCode] = useState<number>(initialQuestion?.code ?? 9709);
  const [paperNum, setPaperNum] = useState<number>(initialQuestion?.paper ?? 1);
  const [session, setSession] = useState(initialQuestion?.session ?? SESSIONS[0]);
  const [variant, setVariant] = useState(String(initialQuestion?.variant ?? VARIANTS[0]));
  const [year, setYear] = useState(initialQuestion?.year ?? YEARS[YEARS.length - 1]);
  const [questionNumber, setQuestionNumber] = useState(String(initialQuestion?.question_number ?? ""));
  const [marks, setMarks] = useState(String(initialQuestion?.marks ?? ""));
  const [questionType, setQuestionType] = useState<"structured" | "mcq">(
    initialQuestion?.questionType === "mcq" ? "mcq" : "structured",
  );
  const [correctOption, setCorrectOption] = useState<McqOption>(initialQuestion?.correctOption ?? "A");
  const [topic, setTopic] = useState(initialQuestion?.topic ?? getPaper(9709, 1).topics[0].value);
  const [text, setText] = useState(initialQuestion?.text ?? "");
  const [contentFile, setContentFile] = useState<File | null>(null);
  const [schemeFile, setSchemeFile] = useState<File | null>(null);
  const [schemeUrl, setSchemeUrl] = useState<string | undefined>(initialQuestion?.marking_scheme?.url);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const currentSubject = getSubject(subjectCode);
  const currentPaper = getPaper(subjectCode, paperNum);

  useEffect(() => {
    if (!id || initialQuestion) return;
    let cancelled = false;
    setLoadingQuestion(true);
    getAdminQuestionByIdRequest(id)
      .then((res) => {
        if (cancelled) return;
        const q = res.question;
        setQuestion(q);
        setSubjectCode(q.code);
        setPaperNum(q.paper ?? 1);
        setSession(q.session);
        setVariant(String(q.variant));
        setYear(q.year);
        setQuestionNumber(String(q.question_number));
        setMarks(String(q.marks));
        setQuestionType(q.questionType === "mcq" ? "mcq" : "structured");
        if (q.correctOption) setCorrectOption(q.correctOption);
        setTopic(q.topic);
        setText(q.text);
        setSchemeUrl(q.marking_scheme?.url);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load question");
      })
      .finally(() => {
        if (!cancelled) setLoadingQuestion(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, initialQuestion]);

  useEffect(() => {
    if (!id || schemeUrl || questionType === "mcq") return;
    let cancelled = false;
    getMarkingSchemeRequest(id)
      .then((res) => {
        if (!cancelled) setSchemeUrl(res.marking_scheme?.url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [id, schemeUrl, questionType]);

  function handleSubjectChange(nextCode: number) {
    const subj = getSubject(nextCode);
    const firstPaper = subj.papers[0];
    setSubjectCode(nextCode);
    setPaperNum(firstPaper.paper);
    setTopic(firstPaper.topics[0].value);
  }

  function handlePaperChange(nextPaper: number) {
    const p = getPaper(subjectCode, nextPaper);
    setPaperNum(nextPaper);
    setTopic(p.topics[0].value);
  }

  const valid = questionNumber.trim() !== "" && marks.trim() !== "" && text.trim() !== "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!id || !valid || submitting) return;

    setSubmitting(true);
    setError("");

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
    if (contentFile) formData.set("content", contentFile);
    if (schemeFile) formData.set("marking_scheme", schemeFile);

    try {
      await updateQuestionRequest(id, formData);
      navigate(`/admin/questions/all?code=${currentSubject.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the question");
      setSubmitting(false);
    }
  }

  if (loadingQuestion) {
    return (
      <div className="min-h-screen bg-admin-paper px-5 py-8 font-body text-[14px] text-admin-graphite">
        Loading question…
      </div>
    );
  }

  if (!question) {
    return (
      <div className="min-h-screen bg-admin-paper px-5 py-8 font-body text-[14px] text-admin-ink">
        <p className="mb-3 text-sm text-ember">{error || "Question not found."}</p>
        <Link to="/admin/questions/all" className="text-sm font-medium text-cobalt hover:underline">Back to all questions</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-admin-paper font-body text-[14px] text-admin-ink">
      <AdminHeader active="all" />

      <main className="mx-auto max-w-[760px] px-5 py-8">
        <h1 className="mb-1 font-display text-2xl font-semibold">
          Edit {question.subject} {question.code} P{question.paper ?? 1}V{question.variant} · {question.session} {question.year} · Q{question.question_number}
        </h1>
        <p className="mb-6 text-[13px] text-admin-graphite">
          Leave an image field untouched to keep the current crop — only choose a new image to replace it.
        </p>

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
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Paper</span>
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
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Type</span>
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value as "structured" | "mcq")}
                className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-medium"
              >
                <option value="structured">Structured / Essay</option>
                <option value="mcq">Multiple Choice (MCQ)</option>
              </select>
            </label>
          </div>

          {questionType === "mcq" && (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-admin-graphite">Correct MCQ option</span>
              <select
                value={correctOption}
                onChange={(e) => setCorrectOption(e.target.value as McqOption)}
                className="w-full cursor-pointer border border-admin-line bg-white px-2.5 py-2 text-sm font-medium"
              >
                {MCQ_OPTS.map((opt) => (
                  <option key={opt} value={opt}>
                    Option {opt}
                  </option>
                ))}
              </select>
            </label>
          )}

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
              className="w-full border border-admin-line bg-white px-2.5 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-4">
            <ImageField label="Question crop" file={contentFile} onChange={setContentFile} initialUrl={question.content.url} />
            <ImageField label="Marking scheme crop" file={schemeFile} onChange={setSchemeFile} initialUrl={schemeUrl} />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={!valid || submitting}
              className="cursor-pointer self-start border-none px-6 py-3 font-body text-sm font-semibold text-cobalt-ink transition-colors disabled:cursor-not-allowed"
              style={{ background: valid && !submitting ? "var(--color-cobalt)" : "var(--color-admin-graphite)", opacity: valid && !submitting ? 1 : 0.5 }}
            >
              {submitting ? "Saving…" : "Save changes"}
            </button>
            <Link to="/admin/questions/all" className="text-sm font-medium text-admin-graphite hover:text-admin-ink hover:underline">
              Cancel
            </Link>
          </div>
        </form>
      </main>
    </div>
  );
}
