import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export default function Header() {
  const { isAdmin, loading } = useAuth();

  return (
    <header className="border-b border-ink-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Link to="/" className="group flex items-baseline gap-2">
          <span className="font-display text-xl font-bold text-ink-950 group-hover:text-ink-700 transition-colors">
            Eksamensarkivet
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm text-ink-600">
          <Link
            to="/"
            className="rounded-lg px-3 py-1.5 hover:bg-ink-100 hover:text-ink-900 transition-colors"
          >
            Courses
          </Link>
          {!loading && (
            <Link
              to={isAdmin ? "/admin" : "/admin/login"}
              className="rounded-lg px-3 py-1.5 hover:bg-ink-100 hover:text-ink-900 transition-colors"
            >
              Admin
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
