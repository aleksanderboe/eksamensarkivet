import { useEffect, useState } from "react";
import { fetchCourse, fetchCourses, fetchExam } from "../api/catalog";
import type { Course, Exam } from "../types";

interface CatalogState {
  courses: Course[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useCatalog(): CatalogState {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetchCourses()
      .then((data) => {
        if (!cancelled) {
          setCourses(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load courses");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return {
    courses,
    loading,
    error,
    refetch: () => setRefreshKey((k) => k + 1),
  };
}

export function useCourse(courseId: string | undefined) {
  const [course, setCourse] = useState<Course | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) {
      setCourse(undefined);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    fetchCourse(courseId)
      .then((data) => {
        if (!cancelled) {
          setCourse(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load course");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [courseId]);

  return { course, loading, error };
}

export function useExam(courseId: string | undefined, examId: string | undefined) {
  const [result, setResult] = useState<
    { course: Course; exam: Exam } | undefined
  >();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId || !examId) {
      setResult(undefined);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    fetchExam(courseId, examId)
      .then((data) => {
        if (!cancelled) {
          setResult(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load exam");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, examId]);

  return { result, loading, error };
}
