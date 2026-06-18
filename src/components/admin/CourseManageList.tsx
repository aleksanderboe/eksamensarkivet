import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { deleteCourseRecord } from "../../api/courses";
import type { Course } from "../../types";
import CourseCreateForm from "./CourseCreateForm";
import CourseEditForm from "./CourseEditForm";

interface CourseManageListProps {
  courses: Course[];
  onChange: () => void;
}

export default function CourseManageList({ courses, onChange }: CourseManageListProps) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...courses].sort((a, b) => a.code.localeCompare(b.code));

    if (!q) return list;

    return list.filter((course) => {
      const haystack = [course.id, course.code, course.title, course.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [courses, query]);

  const editingCourse = courses.find((c) => c.id === editingId);

  async function handleDelete(course: Course) {
    const examCount = course.exams.length;
    const examNote =
      examCount > 0
        ? ` This will also delete ${examCount} exam${examCount === 1 ? "" : "s"}.`
        : "";

    if (
      !window.confirm(
        `Delete course "${course.code} — ${course.title}"?${examNote} This cannot be undone.`,
      )
    ) {
      return;
    }

    setDeletingId(course.id);
    setError(null);

    try {
      await deleteCourseRecord(course.id);
      if (editingId === course.id) setEditingId(null);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <CourseCreateForm onSuccess={onChange} />

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label className="text-sm text-ink-600 flex-1 dark:text-ink-400">
            Search courses
            <input
              type="search"
              placeholder="Code, title..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="mt-1 block w-full select-field"
            />
          </label>
          <p className="text-sm text-ink-500 pb-2.5">
            {filtered.length} of {courses.length}
          </p>
        </div>

        {editingCourse && (
          <CourseEditForm
            course={editingCourse}
            onCancel={() => setEditingId(null)}
            onSuccess={() => {
              setEditingId(null);
              onChange();
            }}
          />
        )}

        {error && (
          <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        )}

        {filtered.length === 0 ? (
          <p className="text-sm text-ink-500 py-8 text-center">
            {courses.length === 0
              ? "No courses yet. Create one above to get started."
              : "No courses match your search."}
          </p>
        ) : (
          <div className="max-h-[min(28rem,60vh)] overflow-y-auto rounded-xl border border-ink-200 dark:border-ink-700">
            <ul className="divide-y divide-ink-100">
              {filtered.map((course) => (
                <li
                  key={course.id}
                  className={`flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                    editingId === course.id ? "bg-accent-500/5" : "bg-white hover:bg-ink-50 dark:bg-ink-900 dark:hover:bg-ink-800"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-ink-900 truncate dark:text-ink-100">
                      {course.code} — {course.title}
                    </p>
                    <p className="text-xs text-ink-400 truncate">
                      {course.id}
                      {` · ${course.exams.length} exam${course.exams.length === 1 ? "" : "s"}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Link
                      to={`/courses/${course.id}`}
                      className="rounded-lg border border-ink-200 px-3 py-1.5 text-sm text-ink-700 hover:bg-white dark:border-ink-600 dark:text-ink-300 dark:hover:bg-ink-800"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEditingId(course.id)}
                      className="rounded-lg border border-ink-200 px-3 py-1.5 text-sm text-ink-700 hover:bg-white dark:border-ink-600 dark:text-ink-300 dark:hover:bg-ink-800"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(course)}
                      disabled={deletingId === course.id}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      {deletingId === course.id ? "..." : "Delete"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
