import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { deleteExamRecord } from "../../api/exams";
import type { Course, Exam } from "../../types";
import { examExtraNotes, examLabel, examSortKey, hasSolution } from "../../types";
import ExamEditForm from "./ExamEditForm";

interface ExamManageListProps {
  courses: Course[];
  onChange: () => void;
}

interface ExamEntry {
  course: Course;
  exam: Exam;
}

export default function ExamManageList({ courses, onChange }: ExamManageListProps) {
  const [filterCourseId, setFilterCourseId] = useState("");
  const [query, setQuery] = useState("");
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: ExamEntry[] = [];

    for (const course of courses) {
      if (filterCourseId && course.id !== filterCourseId) continue;
      for (const exam of course.exams) {
        if (q) {
          const haystack = [
            course.code,
            course.title,
            exam.id,
            exam.notes,
            String(exam.year),
            exam.semester,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) continue;
        }
        list.push({ course, exam });
      }
    }

    return list.sort((a, b) => examSortKey(b.exam) - examSortKey(a.exam));
  }, [courses, filterCourseId, query]);

  const editingEntry = entries.find(({ exam }) => exam.id === editingKey);

  async function handleDelete(exam: Exam) {
    const label = examLabel(exam);
    if (!window.confirm(`Delete exam "${exam.id}" (${label})? This cannot be undone.`)) {
      return;
    }

    setDeletingId(exam.id);
    setError(null);

    try {
      await deleteExamRecord(exam.id);
      if (editingKey === exam.id) setEditingKey(null);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  if (courses.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <label className="text-sm text-ink-600 dark:text-ink-400">
          Search
          <input
            type="search"
            placeholder="Course, year, exam ID..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mt-1 block w-full select-field"
          />
        </label>
        <label className="text-sm text-ink-600 dark:text-ink-400">
          Course
          <select
            value={filterCourseId}
            onChange={(e) => setFilterCourseId(e.target.value)}
            className="mt-1 block w-full sm:w-44 select-field"
          >
            <option value="">All</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-ink-500 pb-2.5">{entries.length} shown</p>
      </div>

      {editingEntry && (
        <ExamEditForm
          courses={courses}
          course={editingEntry.course}
          exam={editingEntry.exam}
          onCancel={() => setEditingKey(null)}
          onSuccess={() => {
            setEditingKey(null);
            onChange();
          }}
        />
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-400">{error}</p>
      )}

      {entries.length === 0 ? (
        <p className="text-sm text-ink-500 py-8 text-center">No exams match your search.</p>
      ) : (
        <div className="max-h-[min(28rem,60vh)] overflow-y-auto rounded-xl border border-ink-200 dark:border-ink-700">
          <ul className="divide-y divide-ink-100">
            {entries.map(({ course, exam }) => {
              const extraNotes = examExtraNotes(exam);
              return (
                <li
                  key={exam.id}
                  className={`flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                    editingKey === exam.id ? "bg-accent-500/5" : "bg-white hover:bg-ink-50 dark:bg-ink-900 dark:hover:bg-ink-800"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-ink-900 truncate dark:text-ink-100">
                      {course.code} &middot; {examLabel(exam)}
                      {extraNotes && (
                        <span className="font-normal text-ink-500"> &middot; {extraNotes}</span>
                      )}
                    </p>
                    <p className="text-xs text-ink-400 truncate">
                      {exam.id} &middot; {hasSolution(exam) ? "Has solution" : "Exam only"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Link
                      to={`/courses/${course.id}/exams/${exam.id}`}
                      className="rounded-lg border border-ink-200 px-3 py-1.5 text-sm text-ink-700 hover:bg-white dark:border-ink-600 dark:text-ink-300 dark:hover:bg-ink-800"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEditingKey(exam.id)}
                      className="rounded-lg border border-ink-200 px-3 py-1.5 text-sm text-ink-700 hover:bg-white dark:border-ink-600 dark:text-ink-300 dark:hover:bg-ink-800"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(exam)}
                      disabled={deletingId === exam.id}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      {deletingId === exam.id ? "..." : "Delete"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
