import { Link } from "react-router-dom";
import type { Course, Exam } from "../types";
import { examExtraNotes, examLabel, examSortKey, hasSolution } from "../types";

interface ExamListProps {
  course: Course;
}

function ExamRow({ course, exam }: { course: Course; exam: Exam }) {
  const solution = hasSolution(exam);
  const extraNotes = examExtraNotes(exam);

  return (
    <Link
      to={`/courses/${course.id}/exams/${exam.id}`}
      className="flex items-center justify-between gap-4 rounded-xl border border-ink-200 bg-white px-5 py-4 transition-colors hover:border-ink-300 hover:bg-ink-50 dark:border-ink-700 dark:bg-ink-900 dark:hover:border-ink-600 dark:hover:bg-ink-800"
    >
      <div>
        <p className="font-medium text-ink-900 dark:text-ink-100">{examLabel(exam)}</p>
        {extraNotes && (
          <p className="mt-0.5 text-sm text-ink-500 dark:text-ink-400">{extraNotes}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {solution ? (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
            {exam.solutionInline ? "Solution included" : "Has solution"}
          </span>
        ) : (
          <span className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-medium text-ink-500 dark:bg-ink-800 dark:text-ink-400">
            Exam only
          </span>
        )}
        <span className="text-ink-400">&rarr;</span>
      </div>
    </Link>
  );
}

export default function ExamList({ course }: ExamListProps) {
  const sorted = [...course.exams].sort(
    (a, b) => examSortKey(b) - examSortKey(a),
  );

  if (sorted.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-ink-300 bg-white px-6 py-12 text-center text-ink-500 dark:border-ink-600 dark:bg-ink-900 dark:text-ink-400">
        No exams uploaded yet for this course.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {sorted.map((exam) => (
        <li key={exam.id}>
          <ExamRow course={course} exam={exam} />
        </li>
      ))}
    </ul>
  );
}
