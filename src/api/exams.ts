import { supabase } from "../lib/supabase";
import type { Semester } from "../types";

export interface UpdateExamInput {
  id: string;
  newId?: string;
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

  const row: Record<string, unknown> = {
    course_id: input.courseId,
    year: input.year,
    semester: input.semester,
    exam_file_url: input.examFileUrl,
    solution_file_url: input.solutionFileUrl ?? null,
    solution_files: input.solutionFiles ?? null,
    solution_inline: input.solutionInline,
    notes: input.notes ?? null,
    sort_order: input.order,
  };

  if (input.newId && input.newId !== input.id) {
    row.id = input.newId;
  }

  const { error } = await supabase.from("exams").update(row).eq("id", input.id);

  if (error) throw new Error(error.message);
}

const MOVE_EXAM_FILES_ENDPOINT = "/.netlify/functions/move-exam-files";

export interface MoveExamFilesInput {
  examId: string;
  toCourseId: string;
  examFileUrl?: string | null;
  solutionFileUrl?: string | null;
  solutionFiles?: string[] | null;
}

export interface MoveExamFilesResult {
  examFileUrl?: string;
  solutionFileUrl?: string | null;
  solutionFiles?: string[];
}

export async function moveExamFiles(
  input: MoveExamFilesInput,
  accessToken: string,
): Promise<MoveExamFilesResult> {
  const response = await fetch(MOVE_EXAM_FILES_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  const payload = (await response.json()) as MoveExamFilesResult & { error?: string };

  if (!response.ok) {
    throw new Error(payload.error ?? "Failed to move exam files");
  }

  return payload;
}

export async function deleteExamRecord(examId: string): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured");

  const { error } = await supabase.from("exams").delete().eq("id", examId);
  if (error) throw new Error(error.message);
}
