import { Route, Routes } from "react-router-dom";
import AdminRoute from "./components/AdminRoute";
import Header from "./components/Header";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import CoursePage from "./pages/CoursePage";
import ExamPage from "./pages/ExamPage";
import HomePage from "./pages/HomePage";

export default function App() {
  return (
    <div className="min-h-screen flex flex-col pt-16">
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/courses/:courseId" element={<CoursePage />} />
          <Route path="/courses/:courseId/exams/:examId" element={<ExamPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
          </Route>
        </Routes>
      </main>
      <footer className="border-t border-ink-200 bg-white py-8 mt-12 dark:border-ink-800 dark:bg-ink-950">
        <div className="mx-auto max-w-5xl px-4 text-center text-sm text-ink-500 dark:text-ink-400">
          Made by{" "}
          <a
            href="https://www.linkedin.com/in/aleksanderbo/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-600 hover:underline"
          >
            Aleksander Bø
          </a>
        </div>
      </footer>
    </div>
  );
}
