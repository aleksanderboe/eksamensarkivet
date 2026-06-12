import { Link, useParams } from "react-router-dom";
import ExamList from "../components/ExamList";
import PageLoader, { PageError } from "../components/PageLoader";
import { useCourse } from "../hooks/useCatalog";

export default function CoursePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { course, loading, error } = useCourse(courseId);

  if (loading) return <PageLoader label="Loading course..." />;
  if (error) return <PageError message={error} />;

  if (!course) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-ink-900">
          Course not found
        </h1>
        <Link to="/" className="mt-4 inline-block text-accent-600 hover:underline">
          Back to courses
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <nav className="mb-6 text-sm text-ink-500">
        <Link to="/" className="hover:text-ink-800">
          Courses
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink-800">{course.code}</span>
      </nav>

      <header className="mb-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-600">
          {course.code}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-ink-950 sm:text-4xl">
          {course.title}
        </h1>
        {course.faculty && (
          <p className="mt-2 text-ink-500">{course.faculty}</p>
        )}
      </header>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-ink-800">
          Available exams
        </h2>
        <ExamList course={course} />
      </section>
    </div>
  );
}
