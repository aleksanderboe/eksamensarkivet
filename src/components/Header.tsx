import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";

function emailSnippet(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email.length > 18 ? `${email.slice(0, 17)}…` : email;

  const shortLocal = local.length > 10 ? `${local.slice(0, 9)}…` : local;
  const shortDomain = domain.length > 12 ? `${domain.slice(0, 11)}…` : domain;
  return `${shortLocal}@${shortDomain}`;
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className="rounded-lg p-1.5 text-ink-600 hover:bg-ink-100 hover:text-ink-900 transition-colors dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
    >
      {isDark ? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden
        >
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
    </button>
  );
}

export default function Header() {
  const { isAdmin, loading, user } = useAuth();

  return (
    <header className="fixed inset-x-0 top-0 z-10 border-b border-ink-200 bg-white dark:border-ink-800 dark:bg-ink-950">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">        <Link to="/" className="group flex items-baseline gap-2">
          <span className="font-display text-xl font-bold text-ink-950 group-hover:text-ink-700 transition-colors dark:text-ink-50 dark:group-hover:text-ink-200">
            Eksamensarkivet
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm text-ink-600 dark:text-ink-400">
          <ThemeToggle />
          {!loading && isAdmin && user?.email && (
            <span
              className="hidden rounded-lg bg-ink-100 px-2.5 py-1 text-xs font-medium text-ink-700 sm:inline dark:bg-ink-800 dark:text-ink-300"
              title={user.email}
            >
              {emailSnippet(user.email)}
            </span>
          )}
          {!loading && (
            <Link
              to={isAdmin ? "/admin" : "/admin/login"}
              className="rounded-lg px-3 py-1.5 hover:bg-ink-100 hover:text-ink-900 transition-colors dark:hover:bg-ink-800 dark:hover:text-ink-100"
            >
              Admin
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
