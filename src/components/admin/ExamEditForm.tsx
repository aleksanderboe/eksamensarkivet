import { FormEvent, useEffect, useState } from "react";
import { updateExamRecord } from "../../api/exams";
import { uploadPdf } from "../../api/upload";
import { useAuth } from "../../contexts/AuthContext";
import type { Course, Exam, Semester } from "../../types";
import { examLabel, solutionPaths } from "../../types";

interface ExamEditFormProps {
  course: Course;
  exam: Exam;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function ExamEditForm({
  course,
  exam,
  onSuccess,
  onCancel,
}: ExamEditFormProps) {
  const { session } = useAuth();
  const [year, setYear] = useState(exam.year);
  const [semester, setSemester] = useState<Semester>(exam.semester);
  const [notes, setNotes] = useState(exam.notes ?? "");
  const [order, setOrder] = useState(exam.order ?? 0);
  const [solutionInline, setSolutionInline] = useState(Boolean(exam.solutionInline));
  const [examFile, setExamFile] = useState<File | null>(null);
  const [solutionFile, setSolutionFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setYear(exam.year);
    setSemester(exam.semester);
    setNotes(exam.notes ?? "");
    setOrder(exam.order ?? 0);
    setSolutionInline(Boolean(exam.solutionInline));
    setExamFile(null);
    setSolutionFile(null);
    setError(null);
  }, [exam]);

  const existingSolutions = solutionPaths(exam);
  const hasMultiPartSolution = (exam.solutionFiles?.length ?? 0) > 1;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!session?.access_token) {
      setError("You must be signed in.");
      return;
    }

    setSubmitting(true);

    try {
      let examFileUrl = exam.examFile;
      if (examFile) {
        examFileUrl = await uploadPdf(
          examFile,
          { courseId: course.id, examId: exam.id, kind: "exam" },
          session.access_token,
        );
      }

      let solutionFileUrl: string | null | undefined = exam.solutionFile ?? null;
      let solutionFiles: string[] | null | undefined = exam.solutionFiles ?? null;

      if (solutionInline) {
        solutionFileUrl = null;
        solutionFiles = null;
      } else if (solutionFile) {
        const url = await uploadPdf(
          solutionFile,
          { courseId: course.id, examId: exam.id, kind: "solution" },
          session.access_token,
        );
        solutionFileUrl = url;
        solutionFiles = null;
      }

      await updateExamRecord({
        id: exam.id,
        courseId: course.id,
        year,
        semester,
        examFileUrl,
        solutionFileUrl,
        solutionFiles,
        solutionInline,
        notes: notes.trim() || null,
        order,
      });

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-accent-500/30 bg-accent-500/5 p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-ink-900">
            Edit {course.code} — {examLabel(exam)}
          </p>
          <p className="text-xs text-ink-500 mt-0.5">ID: {exam.id}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-sm text-ink-500 hover:text-ink-800"
        >
          Cancel
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-ink-700">Year</label>
          <input
            type="number"
            required
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-ink-700">Semester</label>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value as Semester)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          >
            <option value="spring">Spring</option>
            <option value="fall">Fall</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-ink-700">Sort order</label>
          <input
            type="number"
            value={order}
            onChange={(e) => setOrder(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-ink-700">Notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-ink-700">
            Replace exam PDF (optional)
          </label>
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setExamFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm text-ink-600"
          />
          <a
            href={exam.examFile}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-xs text-accent-600 hover:underline"
          >
            View current exam PDF
          </a>
        </div>
        <div>
          <label className="block text-sm font-medium text-ink-700">
            Replace solution PDF (optional)
          </label>
          <input
            type="file"
            accept="application/pdf"
            disabled={solutionInline || hasMultiPartSolution}
            onChange={(e) => setSolutionFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm text-ink-600 disabled:opacity-50"
          />
          {existingSolutions.map((url, i) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 mr-3 inline-block text-xs text-accent-600 hover:underline"
            >
              View solution{existingSolutions.length > 1 ? ` ${i + 1}` : ""}
            </a>
          ))}
          {hasMultiPartSolution && (
            <p className="mt-1 text-xs text-ink-500">
              Multi-part solutions cannot be replaced here yet.
            </p>
          )}
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-ink-700">
        <input
          type="checkbox"
          checked={solutionInline}
          onChange={(e) => setSolutionInline(e.target.checked)}
        />
        Solution is included in the exam PDF
      </label>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-xl bg-ink-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-ink-800 disabled:opacity-60"
      >
        {submitting ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}
