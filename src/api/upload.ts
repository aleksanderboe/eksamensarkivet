import { supabase } from "../lib/supabase";

const UPLOAD_ENDPOINT = "/.netlify/functions/upload-pdf";

export async function uploadPdf(
  file: File,
  options: {
    courseId: string;
    examId: string;
    kind: "exam" | "solution";
    part?: number;
  },
  accessToken: string,
): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  form.append("courseId", options.courseId);
  form.append("examId", options.examId);
  form.append("kind", options.kind);
  if (options.part !== undefined) {
    form.append("part", String(options.part));
  }

  const response = await fetch(UPLOAD_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });

  const payload = (await response.json()) as { url?: string; error?: string };

  if (!response.ok) {
    throw new Error(payload.error ?? "Upload failed");
  }

  if (!payload.url) {
    throw new Error("Upload did not return a URL");
  }

  return payload.url;
}

export interface CreateExamInput {
  id: string;
  courseId: string;
  year: number;
  semester: "spring" | "fall";
  examFileUrl: string;
  solutionFileUrl?: string;
  solutionInline?: boolean;
  notes?: string;
  order?: number;
}

export async function createExamRecord(input: CreateExamInput): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured");

  const { error } = await supabase.from("exams").insert({
    id: input.id,
    course_id: input.courseId,
    year: input.year,
    semester: input.semester,
    exam_file_url: input.examFileUrl,
    solution_file_url: input.solutionFileUrl ?? null,
    solution_inline: input.solutionInline ?? false,
    notes: input.notes ?? null,
    sort_order: input.order ?? 0,
  });

  if (error) throw new Error(error.message);
}
