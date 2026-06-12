import { FormEvent, useState } from "react";
import { courseIdFromCode, createCourseRecord } from "../../api/courses";

interface CourseCreateFormProps {
  onSuccess: () => void;
}

export default function CourseCreateForm({ onSuccess }: CourseCreateFormProps) {
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [faculty, setFaculty] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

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
      const id = courseIdFromCode(trimmedCode);
      await createCourseRecord({
        id,
        code: trimmedCode,
        title: trimmedTitle,
        faculty: faculty.trim() || null,
        description: description.trim() || null,
      });

      setSuccess(`Created course "${trimmedCode}".`);
      setCode("");
      setTitle("");
      setFaculty("");
      setDescription("");
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSubmitting(false);
    }
  }

  const previewId = code.trim() ? courseIdFromCode(code) : "";

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-ink-200 bg-ink-50/50 p-5">
      <div>
        <h3 className="text-sm font-semibold text-ink-900">Add new course</h3>
        <p className="mt-1 text-xs text-ink-500">
          Course ID is generated from the code (e.g. ELE200).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="courseCode" className="block text-sm font-medium text-ink-700">
            Course code
          </label>
          <input
            id="courseCode"
            type="text"
            required
            placeholder="e.g. ELE200"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
          {previewId && (
            <p className="mt-1 text-xs text-ink-500">ID: {previewId}</p>
          )}
        </div>

        <div>
          <label htmlFor="courseTitle" className="block text-sm font-medium text-ink-700">
            Title
          </label>
          <input
            id="courseTitle"
            type="text"
            required
            placeholder="e.g. Electrical Engineering 1"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="courseFaculty" className="block text-sm font-medium text-ink-700">
            Faculty
          </label>
          <input
            id="courseFaculty"
            type="text"
            placeholder="Optional"
            value={faculty}
            onChange={(e) => setFaculty(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="courseDescription" className="block text-sm font-medium text-ink-700">
            Description
          </label>
          <textarea
            id="courseDescription"
            rows={2}
            placeholder="Optional short description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-ink-900"
          />
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {success && (
        <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-xl bg-ink-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-ink-800 disabled:opacity-60"
      >
        {submitting ? "Creating..." : "Create course"}
      </button>
    </form>
  );
}
