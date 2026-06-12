import { useMemo, useState } from "react";
import CourseCard from "../components/CourseCard";
import PageLoader, { PageError } from "../components/PageLoader";
import { useCatalog } from "../hooks/useCatalog";

export default function HomePage() {
  const [query, setQuery] = useState("");
  const { courses, loading, error } = useCatalog();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.faculty?.toLowerCase().includes(q),
    );
  }, [courses, query]);

  const totalExams = courses.reduce((n, c) => n + c.exams.length, 0);

  if (loading) return <PageLoader label="Loading courses..." />;
  if (error) return <PageError message={error} />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <section className="mb-12">
        <h1 className="font-display text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">
          Practice with past exams
        </h1>
        <div className="mt-6 flex flex-wrap gap-4 text-sm text-ink-500">
          <span className="rounded-lg bg-white px-3 py-1.5 border border-ink-200">
            {courses.length} courses
          </span>
          <span className="rounded-lg bg-white px-3 py-1.5 border border-ink-200">
            {totalExams} exams
          </span>
        </div>
      </section>

      <section>
        <label htmlFor="search" className="sr-only">
          Search courses
        </label>
        <input
          id="search"
          type="search"
          placeholder="Search by course code or title..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mb-8 w-full rounded-xl border border-ink-200 bg-white px-4 py-3 text-ink-900 placeholder:text-ink-400 shadow-sm focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/20"
        />

        {filtered.length === 0 ? (
          <p className="text-center text-ink-500 py-12">
            No courses match &ldquo;{query}&rdquo;
          </p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2">
            {filtered.map((course) => (
              <li key={course.id}>
                <CourseCard course={course} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
