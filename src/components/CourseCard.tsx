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
      className="group block rounded-2xl border border-ink-200 bg-white p-6 shadow-sm transition-all hover:border-accent-500/40 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-600">
            {course.code}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-ink-950 group-hover:text-ink-700">
            {course.title}
          </h2>
          {course.faculty && (
            <p className="mt-1 text-sm text-ink-500">{course.faculty}</p>
          )}
        </div>
        <span className="shrink-0 rounded-full bg-ink-100 px-3 py-1 text-xs font-medium text-ink-600">
          {examCount} {examCount === 1 ? "exam" : "exams"}
        </span>
      </div>
      <div className="mt-4 flex items-center gap-3 text-xs text-ink-500">
        <span>{withSolutions} with solutions</span>
        <span aria-hidden className="text-ink-300">|</span>
        <span className="text-accent-600 font-medium group-hover:underline">
          Browse exams
        </span>
      </div>
    </Link>
  );
}
