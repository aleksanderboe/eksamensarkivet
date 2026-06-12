import { supabase } from "../lib/supabase";
import type { Semester } from "../types";

export interface UpdateExamInput {
  id: string;
  courseId: string;
  year: number;
  semester: Semester;
  examFileUrl: string;
  solutionFileUrl?: string | null;
  solutionFiles?: string[] | null;
  solutionInline: boolean;
  notes?: string | null;
  order: number;
}

export async function updateExamRecord(input: UpdateExamInput): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured");

  const { error } = await supabase
    .from("exams")
    .update({
      course_id: input.courseId,
      year: input.year,
      semester: input.semester,
      exam_file_url: input.examFileUrl,
      solution_file_url: input.solutionFileUrl ?? null,
      solution_files: input.solutionFiles ?? null,
      solution_inline: input.solutionInline,
      notes: input.notes ?? null,
      sort_order: input.order,
    })
    .eq("id", input.id);

  if (error) throw new Error(error.message);
}

export async function deleteExamRecord(examId: string): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured");

  const { error } = await supabase.from("exams").delete().eq("id", examId);
  if (error) throw new Error(error.message);
}
