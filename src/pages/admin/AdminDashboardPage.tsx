import { useState } from "react";
import { Link } from "react-router-dom";
import CourseManageList from "../../components/admin/CourseManageList";
import ExamManageList from "../../components/admin/ExamManageList";
import ExamUploadForm from "../../components/admin/ExamUploadForm";
import PageLoader from "../../components/PageLoader";
import { useAuth } from "../../contexts/AuthContext";
import { useCatalog } from "../../hooks/useCatalog";

type AdminTab = "courses" | "upload" | "manage";

export default function AdminDashboardPage() {
  const { user, signOut } = useAuth();
  const { courses, loading, refetch } = useCatalog();
  const [tab, setTab] = useState<AdminTab>("upload");

  const totalExams = courses.reduce((n, c) => n + c.exams.length, 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-600">
            Admin
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-ink-950 dark:text-ink-50">
            Dashboard
          </h1>
          <p className="mt-2 text-sm text-ink-600 dark:text-ink-400">
            Signed in as {user?.email}
            {!loading && (
              <span className="text-ink-400">
                {" "}
                 {courses.length} courses and {totalExams} exams
              </span>
            )}
          </p>
        </div>
        <button
          onClick={() => signOut()}
          className="btn-outline"
        >
          Sign out
        </button>
      </div>

      <div className="mt-8 inline-flex flex-wrap rounded-xl border border-ink-200 bg-white p-1 dark:border-ink-700 dark:bg-ink-900">
        <button
          type="button"
          onClick={() => setTab("courses")}
          className={`rounded-lg px-5 py-2.5 text-sm font-medium transition-colors ${
            tab === "courses"
              ? "bg-ink-900 text-white dark:bg-ink-100 dark:text-ink-900"
              : "text-ink-600 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100"
          }`}
        >
          Manage courses
          {!loading && courses.length > 0 && (
            <span
              className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                tab === "courses" ? "bg-white/20" : "bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300"
              }`}
            >
              {courses.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("upload")}
          className={`rounded-lg px-5 py-2.5 text-sm font-medium transition-colors ${
            tab === "upload"
              ? "bg-ink-900 text-white dark:bg-ink-100 dark:text-ink-900"
              : "text-ink-600 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100"
          }`}
        >
          Upload exam
        </button>
        <button
          type="button"
          onClick={() => setTab("manage")}
          className={`rounded-lg px-5 py-2.5 text-sm font-medium transition-colors ${
            tab === "manage"
              ? "bg-ink-900 text-white dark:bg-ink-100 dark:text-ink-900"
              : "text-ink-600 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100"
          }`}
        >
          Manage exams
          {!loading && totalExams > 0 && (
            <span
              className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                tab === "manage" ? "bg-white/20" : "bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300"
              }`}
            >
              {totalExams}
            </span>
          )}
        </button>
      </div>

      <section className="mt-6 rounded-2xl border border-ink-200 bg-white p-8 dark:border-ink-700 dark:bg-ink-900">
        {loading ? (
          <PageLoader label="Loading..." />
        ) : tab === "courses" ? (
          <>
            <h2 className="text-lg font-semibold text-ink-900 dark:text-ink-100">Manage courses</h2>
            <p className="mt-1 text-sm text-ink-600 dark:text-ink-400">
              Add, edit, or delete courses. Deleting a course also removes its exams.
            </p>
            <div className="mt-6">
              <CourseManageList courses={courses} onChange={refetch} />
            </div>
          </>
        ) : tab === "upload" ? (
          <>
            <h2 className="text-lg font-semibold text-ink-900 dark:text-ink-100">Upload new exam</h2>
            <div className="mt-6">
              <ExamUploadForm
                courses={courses}
                onSuccess={() => {
                  refetch();
                  setTab("manage");
                }}
                onAddCourse={() => setTab("courses")}
              />
            </div>
          </>
        ) : (
          <>
            <h2 className="text-lg font-semibold text-ink-900 dark:text-ink-100">Manage exams</h2>
            <p className="mt-1 text-sm text-ink-600 dark:text-ink-400">
              Search, edit, or delete existing exams.
            </p>
            <div className="mt-6">
              <ExamManageList courses={courses} onChange={refetch} />
            </div>
          </>
        )}
      </section>

      <p className="mt-8 text-sm text-ink-500 dark:text-ink-400">
        <Link to="/" className="text-accent-600 hover:underline">
          View public site
        </Link>
      </p>
    </div>
  );
}
