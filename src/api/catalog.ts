import { courses as staticCourses } from "../data/catalog";
import {
  isSupabaseConfigured,
  supabase,
  type DbCourse,
  type DbExam,
} from "../lib/supabase";
import type { Course, Exam, Semester } from "../types";

function mapExam(row: DbExam): Exam {
  const solutionFiles = row.solution_files?.length
    ? row.solution_files
    : undefined;

  return {
    id: row.id,
    year: row.year,
    semester: row.semester as Semester,
    examFile: row.exam_file_url,
    solutionFile: row.solution_file_url ?? undefined,
    solutionFiles,
    solutionInline: row.solution_inline || undefined,
    notes: row.notes ?? undefined,
    order: row.sort_order || undefined,
  };
}

function mapCourse(row: DbCourse, exams: Exam[]): Course {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    faculty: row.faculty ?? undefined,
    description: row.description ?? undefined,
    exams,
  };
}

async function fetchFromSupabase(): Promise<Course[]> {
  if (!supabase) return staticCourses;

  const { data: courseRows, error: courseError } = await supabase
    .from("courses")
    .select("*")
    .order("code");

  if (courseError) throw new Error(courseError.message);

  const { data: examRows, error: examError } = await supabase
    .from("exams")
    .select("*");

  if (examError) throw new Error(examError.message);

  const examsByCourse = new Map<string, Exam[]>();
  for (const row of (examRows ?? []) as DbExam[]) {
    const list = examsByCourse.get(row.course_id) ?? [];
    list.push(mapExam(row));
    examsByCourse.set(row.course_id, list);
  }

  return ((courseRows ?? []) as DbCourse[]).map((row) =>
    mapCourse(row, examsByCourse.get(row.id) ?? []),
  );
}

export async function fetchCourses(): Promise<Course[]> {
  if (!isSupabaseConfigured) {
    return staticCourses;
  }

  try {
    return await fetchFromSupabase();
  } catch (err) {
    console.error("Supabase fetch failed, using static catalog:", err);
    return staticCourses;
  }
}

export async function fetchCourse(id: string): Promise<Course | undefined> {
  const all = await fetchCourses();
  return all.find((c) => c.id === id);
}

export async function fetchExam(
  courseId: string,
  examId: string,
): Promise<{ course: Course; exam: Exam } | undefined> {
  const course = await fetchCourse(courseId);
  if (!course) return undefined;
  const exam = course.exams.find((e) => e.id === examId);
  if (!exam) return undefined;
  return { course, exam };
}

export function isUsingStaticCatalog(): boolean {
  return !isSupabaseConfigured;
}
