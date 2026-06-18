import { Link } from "react-router-dom";

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export default function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav className="mb-6 text-sm text-ink-500 dark:text-ink-400">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;

        return (
          <span key={`${item.label}-${index}`}>
            {index > 0 && <span className="mx-2">/</span>}
            {item.to && !isLast ? (
              <Link
                to={item.to}
                className="hover:text-ink-800 dark:hover:text-ink-200"
              >
                {item.label}
              </Link>
            ) : (
              <span className="text-ink-800 dark:text-ink-200">{item.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
