import { FormEvent, useEffect, useMemo, useState } from "react";
import { moveExamFiles, updateExamRecord } from "../../api/exams";
import { uploadPdf } from "../../api/upload";
import { useAuth } from "../../contexts/AuthContext";
import type { Course, Exam, ExamType, Semester } from "../../types";
import {
  examIdForCourseChange,
  examLabel,
  findAvailableExamId,
  normalizeExamType,
  solutionPaths,
} from "../../types";
import ExamTypeSelect from "./ExamTypeSelect";

interface ExamEditFormProps {
  courses: Course[];
  course: Course;
  exam: Exam;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function ExamEditForm({
  courses,
  course,
  exam,
  onSuccess,
  onCancel,
}: ExamEditFormProps) {
  const { session } = useAuth();
  const [courseId, setCourseId] = useState(course.id);
  const [year, setYear] = useState(exam.year);
  const [semester, setSemester] = useState<Semester>(exam.semester);
  const [examType, setExamType] = useState<ExamType>(normalizeExamType(exam.notes));
  const [order, setOrder] = useState(exam.order ?? 0);
  const [solutionInline, setSolutionInline] = useState(Boolean(exam.solutionInline));
  const [examFile, setExamFile] = useState<File | null>(null);
  const [solutionFile, setSolutionFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCourseId(course.id);
    setYear(exam.year);
    setSemester(exam.semester);
    setExamType(normalizeExamType(exam.notes));
    setOrder(exam.order ?? 0);
    setSolutionInline(Boolean(exam.solutionInline));
    setExamFile(null);
    setSolutionFile(null);
    setError(null);
  }, [course.id, exam]);

  const existingSolutions = solutionPaths(exam);
  const hasMultiPartSolution = (exam.solutionFiles?.length ?? 0) > 1;
  const courseChanged = courseId !== course.id;
  const targetCourse = courses.find((c) => c.id === courseId) ?? course;

  const baseExamId = useMemo(
    () =>
      examIdForCourseChange(
        exam.id,
        course.id,
        courseId,
        year,
        semester,
        examType,
        order,
      ),
    [course.id, courseId, exam.id, examType, order, semester, year],
  );

  const targetExamId = useMemo(() => {
    const existingIds = courses
      .flatMap((c) => c.exams.map((e) => e.id))
      .filter((id) => id !== exam.id);
    return findAvailableExamId(baseExamId, existingIds);
  }, [baseExamId, courses, exam.id]);

  const idWillChange = targetExamId !== exam.id;
  const idConflict = idWillChange && targetExamId !== baseExamId;
  const needsFileMove = courseChanged || idWillChange;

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
      let solutionFileUrl: string | null | undefined = exam.solutionFile ?? null;
      let solutionFiles: string[] | null | undefined = exam.solutionFiles ?? null;

      if (needsFileMove) {
        const moveInput = {
          examId: targetExamId,
          toCourseId: courseId,
          examFileUrl: examFile ? undefined : exam.examFile,
          solutionFileUrl:
            solutionInline || solutionFile || hasMultiPartSolution
              ? undefined
              : exam.solutionFile,
          solutionFiles:
            solutionInline || solutionFile || !hasMultiPartSolution
              ? undefined
              : exam.solutionFiles,
        };

        const hasFilesToMove =
          moveInput.examFileUrl ||
          moveInput.solutionFileUrl ||
          (moveInput.solutionFiles?.length ?? 0) > 0;

        if (hasFilesToMove) {
          const moved = await moveExamFiles(moveInput, session.access_token);

          if (!examFile && moved.examFileUrl) {
            examFileUrl = moved.examFileUrl;
          }
          if (!solutionFile && !solutionInline && !hasMultiPartSolution && moved.solutionFileUrl) {
            solutionFileUrl = moved.solutionFileUrl;
            solutionFiles = null;
          }
          if (!solutionFile && !solutionInline && hasMultiPartSolution && moved.solutionFiles) {
            solutionFiles = moved.solutionFiles;
            solutionFileUrl = null;
          }
        }
      }

      if (examFile) {
        examFileUrl = await uploadPdf(
          examFile,
          { courseId, examId: targetExamId, kind: "exam" },
          session.access_token,
        );
      }

      if (solutionInline) {
        solutionFileUrl = null;
        solutionFiles = null;
      } else if (solutionFile) {
        const url = await uploadPdf(
          solutionFile,
          { courseId, examId: targetExamId, kind: "solution" },
          session.access_token,
        );
        solutionFileUrl = url;
        solutionFiles = null;
      }

      await updateExamRecord({
        id: exam.id,
        newId: idWillChange ? targetExamId : undefined,
        courseId,
        year,
        semester,
        examFileUrl,
        solutionFileUrl,
        solutionFiles,
        solutionInline,
        notes: examType,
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
          <p className="text-sm font-medium text-ink-900 dark:text-ink-100">
            Edit {targetCourse.code} &mdash; {examLabel(exam)}
          </p>
          <p className="text-xs text-ink-500 mt-0.5">
            ID: {exam.id}
            {idWillChange && (
              <span className="text-amber-700"> → {targetExamId}</span>
            )}
          </p>
          {courseChanged && (
            <p className="text-xs text-amber-700 mt-1">
              Moving from {course.code} to {targetCourse.code}
            </p>
          )}
          {idConflict && (
            <p className="text-xs text-amber-700 mt-1">
              {baseExamId} already exists — using {targetExamId}
            </p>
          )}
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
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-ink-700 dark:text-ink-300">Course</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="mt-1 select-field"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-ink-700 dark:text-ink-300">Year</label>
          <input
            type="number"
            required
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="mt-1 select-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-ink-700 dark:text-ink-300">Semester</label>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value as Semester)}
            className="mt-1 select-field"
          >
            <option value="spring">Spring</option>
            <option value="fall">Fall</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-ink-700 dark:text-ink-300">Sort order</label>
          <input
            type="number"
            value={order}
            onChange={(e) => setOrder(Number(e.target.value))}
            className="mt-1 select-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-ink-700 dark:text-ink-300">Exam type</label>
          <ExamTypeSelect
            value={examType}
            onChange={setExamType}
            className="mt-1 select-field"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Replace exam PDF (optional)
          </label>
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setExamFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm text-ink-600 dark:text-ink-400"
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
          <label className="block text-sm font-medium text-ink-700 dark:text-ink-300">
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

      <button
        type="submit"
        disabled={submitting}
        className="rounded-xl bg-ink-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-ink-800 disabled:opacity-60 dark:bg-ink-100 dark:text-ink-900 dark:hover:bg-ink-200"
      >
        {submitting ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}
