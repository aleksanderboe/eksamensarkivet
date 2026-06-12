import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import PageLoader, { PageError } from "../components/PageLoader";
import PdfViewer from "../components/PdfViewer";
import { useExam } from "../hooks/useCatalog";
import { examExtraNotes, examLabel, hasSolution, solutionPaths } from "../types";

type Tab = "exam" | "solution";

export default function ExamPage() {
  const { courseId, examId } = useParams<{ courseId: string; examId: string }>();
  const { result, loading, error } = useExam(courseId, examId);
  const [tab, setTab] = useState<Tab>("exam");
  const [solutionIndex, setSolutionIndex] = useState(0);

  if (loading) return <PageLoader label="Loading exam..." />;
  if (error) return <PageError message={error} />;

  if (!result) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-ink-900">
          Exam not found
        </h1>
        <Link to="/" className="mt-4 inline-block text-accent-600 hover:underline">
          Back to courses
        </Link>
      </div>
    );
  }

  const { course, exam } = result;
  const label = examLabel(exam);
  const solutions = solutionPaths(exam);
  const showSolutionTab = solutions.length > 0;
  const activeSolution = solutions[solutionIndex] ?? solutions[0];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <nav className="mb-6 text-sm text-ink-500">
        <Link to="/" className="hover:text-ink-800">
          Courses
        </Link>
        <span className="mx-2">/</span>
        <Link to={`/courses/${course.id}`} className="hover:text-ink-800">
          {course.code}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink-800">{label}</span>
      </nav>

      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-600">
            {course.code} - {course.title}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink-950 sm:text-3xl">
            {label}
          </h1>
          {exam.solutionInline && (
            <p className="mt-2 text-sm text-emerald-700">
              Solution is included in the exam PDF.
            </p>
          )}
          {examExtraNotes(exam) && (
            <p className="mt-2 text-sm text-ink-500">{examExtraNotes(exam)}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={exam.examFile}
            download
            className="rounded-lg border border-ink-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
          >
            Download exam
          </a>
          {solutions.map((file, i) => (
            <a
              key={file}
              href={file}
              download
              className="rounded-lg border border-ink-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
            >
              {solutions.length > 1 ? `Download solution ${i + 1}` : "Download solution"}
            </a>
          ))}
        </div>
      </header>

      {showSolutionTab && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            className="inline-flex rounded-xl border border-ink-200 bg-white p-1"
          >
            <button
              role="tab"
              aria-selected={tab === "exam"}
              onClick={() => setTab("exam")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                tab === "exam"
                  ? "bg-ink-900 text-white"
                  : "text-ink-600 hover:text-ink-900"
              }`}
            >
              Exam paper
            </button>
            <button
              role="tab"
              aria-selected={tab === "solution"}
              onClick={() => setTab("solution")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                tab === "solution"
                  ? "bg-ink-900 text-white"
                  : "text-ink-600 hover:text-ink-900"
              }`}
            >
              Solution
            </button>
          </div>

          {tab === "solution" && solutions.length > 1 && (
            <div className="inline-flex rounded-xl border border-ink-200 bg-white p-1">
              {solutions.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setSolutionIndex(i)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    solutionIndex === i
                      ? "bg-ink-100 text-ink-900"
                      : "text-ink-600 hover:text-ink-900"
                  }`}
                >
                  Part {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!showSolutionTab && hasSolution(exam) && (
        <p className="mb-4 text-sm text-ink-500">
          Viewing exam paper (solution included in same file).
        </p>
      )}

      <PdfViewer
        src={tab === "solution" && activeSolution ? activeSolution : exam.examFile}
        title={`${course.code} ${label} ${tab === "solution" ? "solution" : "exam"}`}
      />

      <div className="mt-8">
        <Link
          to={`/courses/${course.id}`}
          className="text-sm text-accent-600 hover:underline"
        >
          All {course.code} exams
        </Link>
      </div>
    </div>
  );
}
