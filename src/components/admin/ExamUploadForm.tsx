import { FormEvent, useEffect, useState } from "react";
import { createExamRecord, uploadPdf } from "../../api/upload";
import { useAuth } from "../../contexts/AuthContext";
import type { Course, ExamType, Semester } from "../../types";
import { DEFAULT_EXAM_TYPE } from "../../types";
import ExamTypeSelect from "./ExamTypeSelect";

interface ExamUploadFormProps {
  courses: Course[];
  onSuccess: () => void;
  onAddCourse?: () => void;
}

export default function ExamUploadForm({ courses, onSuccess, onAddCourse }: ExamUploadFormProps) {
  const { session } = useAuth();

  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [year, setYear] = useState(new Date().getFullYear());
  const [semester, setSemester] = useState<Semester>("spring");
  const [examId, setExamId] = useState("");
  const [examType, setExamType] = useState<ExamType>(DEFAULT_EXAM_TYPE);
  const [order, setOrder] = useState(0);
  const [solutionInline, setSolutionInline] = useState(false);
  const [examFile, setExamFile] = useState<File | null>(null);
  const [solutionFile, setSolutionFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (courses.length === 0) return;
    if (!courseId || !courses.some((c) => c.id === courseId)) {
      setCourseId(courses[0].id);
    }
  }, [courses, courseId]);

  function suggestedExamId() {
    if (!courseId) return "";
    const base = `${courseId}-${year}-${semester}`;
    return order > 0 ? `${base}-${order}` : base;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!session?.access_token) {
      setError("You must be signed in to upload.");
      return;
    }

    if (!examFile) {
      setError("Exam PDF is required.");
      return;
    }

    if (!courseId) {
      setError("Select a course.");
      return;
    }

    const finalExamId = examId.trim() || suggestedExamId();
    if (!finalExamId) {
      setError("Exam ID is required.");
      return;
    }

    setSubmitting(true);

    try {
      const examUrl = await uploadPdf(
        examFile,
        { courseId, examId: finalExamId, kind: "exam" },
        session.access_token,
      );

      let solutionUrl: string | undefined;
      if (solutionFile && !solutionInline) {
        solutionUrl = await uploadPdf(
          solutionFile,
          { courseId, examId: finalExamId, kind: "solution" },
          session.access_token,
        );
      }

      await createExamRecord({
        id: finalExamId,
        courseId,
        year,
        semester,
        examFileUrl: examUrl,
        solutionFileUrl: solutionUrl,
        solutionInline,
        notes: examType,
        order: order || undefined,
      });

      setSuccess(`Uploaded exam "${finalExamId}".`);
      setExamFile(null);
      setSolutionFile(null);
      setExamId("");
      setExamType(DEFAULT_EXAM_TYPE);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (courses.length === 0) {
    return (
      <div className="text-sm text-ink-600 dark:text-ink-400">
        <p>Add at least one course before uploading exams.</p>
        {onAddCourse && (
          <button
            type="button"
            onClick={onAddCourse}
            className="mt-3 btn-outline"
          >
            Go to Manage courses
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="course" className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Course
          </label>
          <select
            id="course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="mt-1 input-field"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} - {c.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="examId" className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Exam ID
          </label>
          <input
            id="examId"
            type="text"
            placeholder={suggestedExamId() || "e.g. MAT200-2026-spring"}
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="mt-1 input-field"
          />
          <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
            Leave blank to auto-generate from course, year, and semester.
          </p>
        </div>

        <div>
          <label htmlFor="year" className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Year
          </label>
          <input
            id="year"
            type="number"
            required
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="mt-1 input-field"
          />
        </div>

        <div>
          <label htmlFor="semester" className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Semester
          </label>
          <select
            id="semester"
            value={semester}
            onChange={(e) => setSemester(e.target.value as Semester)}
            className="mt-1 input-field"
          >
            <option value="spring">Spring</option>
            <option value="fall">Fall</option>
          </select>
        </div>

        <div>
          <label htmlFor="order" className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Sort order
          </label>
          <input
            id="order"
            type="number"
            value={order}
            onChange={(e) => setOrder(Number(e.target.value))}
            className="mt-1 input-field"
          />
          <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
            Use when multiple exams share the same year and semester.
          </p>
        </div>

        <div>
          <label htmlFor="examType" className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Exam type
          </label>
          <ExamTypeSelect id="examType" value={examType} onChange={setExamType} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="examFile" className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Exam PDF
          </label>
          <input
            id="examFile"
            type="file"
            accept="application/pdf"
            required
            onChange={(e) => setExamFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm text-ink-600 dark:text-ink-400"
          />
        </div>

        <div>
          <label htmlFor="solutionFile" className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Solution PDF (optional)
          </label>
          <input
            id="solutionFile"
            type="file"
            accept="application/pdf"
            disabled={solutionInline}
            onChange={(e) => setSolutionFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm text-ink-600 disabled:opacity-50 dark:text-ink-400"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-ink-700 dark:text-ink-300">
        <input
          type="checkbox"
          checked={solutionInline}
          onChange={(e) => setSolutionInline(e.target.checked)}
        />
        Solution is included in the exam PDF
      </label>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-400">{error}</p>
      )}
      {success && (
        <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
          {success}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-xl bg-ink-900 px-5 py-3 text-sm font-medium text-white hover:bg-ink-800 disabled:opacity-60 dark:bg-ink-100 dark:text-ink-900 dark:hover:bg-ink-200"
      >
        {submitting ? "Uploading..." : "Upload exam"}
      </button>
    </form>
  );
}
