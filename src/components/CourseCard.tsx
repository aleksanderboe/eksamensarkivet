import { Link } from "react-router-dom";
import type { Course } from "../types";

interface CourseCardProps {
  course: Course;
}

export default function CourseCard({ course }: CourseCardProps) {
  const examCount = course.exams.length;
  const withSolutions = course.exams.filter(
    (e) => e.solutionFile || e.solutionInline,
  ).length;

  return (
    <Link
      to={`/courses/${course.id}`}
      className="group flex h-full flex-col rounded-2xl border border-ink-200 bg-white p-6 shadow-sm transition-all hover:border-accent-500/40 hover:shadow-md dark:border-ink-700 dark:bg-ink-900 dark:hover:border-accent-500/50"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-600">
            {course.code}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-ink-950 group-hover:text-ink-700 dark:text-ink-50 dark:group-hover:text-ink-200">
            {course.title}
          </h2>
        </div>
        <span className="shrink-0 rounded-full bg-ink-100 px-3 py-1 text-xs font-medium text-ink-600 dark:bg-ink-800 dark:text-ink-300">
          {examCount} {examCount === 1 ? "exam" : "exams"}
        </span>
      </div>
      <p className="mt-auto pt-4 text-xs text-ink-500 dark:text-ink-400">
        {withSolutions} with solutions
      </p>
    </Link>
  );
}
