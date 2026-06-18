interface PageLoaderProps {
  label?: string;
}

export default function PageLoader({ label = "Loading..." }: PageLoaderProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-24 text-center">
      <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-ink-200 border-t-accent-500 dark:border-ink-700" />
      <p className="mt-4 text-sm text-ink-500 dark:text-ink-400">{label}</p>
    </div>
  );
}

interface PageErrorProps {
  message: string;
}

export function PageError({ message }: PageErrorProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-24 text-center">
      <p className="text-ink-700 dark:text-ink-300">{message}</p>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">
        Check your Supabase connection or try again later.
      </p>
    </div>
  );
}
