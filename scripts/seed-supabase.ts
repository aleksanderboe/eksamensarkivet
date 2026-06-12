import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { courses } from "../src/data/catalog";
import type { Exam } from "../src/types";
import { normalizeSupabaseUrl } from "../src/lib/supabaseUrl";

const url = normalizeSupabaseUrl(
  process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "",
);
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "Missing SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.",
  );
  console.error("Add them to a .env file in the project root.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey);

function examRow(exam: Exam, courseId: string) {
  return {
    id: exam.id,
    course_id: courseId,
    year: exam.year,
    semester: exam.semester,
    exam_file_url: exam.examFile,
    solution_file_url: exam.solutionFile ?? null,
    solution_files: exam.solutionFiles ?? null,
    solution_inline: exam.solutionInline ?? false,
    notes: exam.notes ?? null,
    sort_order: exam.order ?? 0,
  };
}

async function seed() {
  console.log(`Seeding ${courses.length} courses...`);

  for (const course of courses) {
    const { error: courseError } = await supabase.from("courses").upsert(
      {
        id: course.id,
        code: course.code,
        title: course.title,
        faculty: course.faculty ?? null,
        description: course.description ?? null,
      },
      { onConflict: "id" },
    );

    if (courseError) {
      throw new Error(`Course ${course.id}: ${courseError.message}`);
    }

    const rows = course.exams.map((exam) => examRow(exam, course.id));
    const { error: examsError } = await supabase.from("exams").upsert(rows, {
      onConflict: "id",
    });

    if (examsError) {
      throw new Error(`Exams for ${course.id}: ${examsError.message}`);
    }

    console.log(`  ${course.code}: ${course.exams.length} exams`);
  }

  const totalExams = courses.reduce((n, c) => n + c.exams.length, 0);
  console.log(`Done. ${courses.length} courses, ${totalExams} exams.`);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
