import { FormEvent, useEffect, useState } from "react";
import { updateCourseRecord } from "../../api/courses";
import type { Course } from "../../types";

interface CourseEditFormProps {
  course: Course;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function CourseEditForm({
  course,
  onSuccess,
  onCancel,
}: CourseEditFormProps) {
  const [code, setCode] = useState(course.code);
  const [title, setTitle] = useState(course.title);
  const [faculty, setFaculty] = useState(course.faculty ?? "");
  const [description, setDescription] = useState(course.description ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCode(course.code);
    setTitle(course.title);
    setFaculty(course.faculty ?? "");
    setDescription(course.description ?? "");
    setError(null);
  }, [course]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedCode = code.trim();
    const trimmedTitle = title.trim();

    if (!trimmedCode) {
      setError("Course code is required.");
      return;
    }

    if (!trimmedTitle) {
      setError("Course title is required.");
      return;
    }

    setSubmitting(true);

    try {
      await updateCourseRecord({
        id: course.id,
        code: trimmedCode,
        title: trimmedTitle,
        faculty: faculty.trim() || null,
        description: description.trim() || null,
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
          <p className="text-sm font-medium text-ink-900">Edit {course.code}</p>
          <p className="text-xs text-ink-500 mt-0.5">ID: {course.id}</p>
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
          <label className="block text-sm font-medium text-ink-700">Course code</label>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-ink-700">Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-ink-700">Faculty</label>
          <input
            type="text"
            value={faculty}
            onChange={(e) => setFaculty(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-ink-700">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>
      </div>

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
