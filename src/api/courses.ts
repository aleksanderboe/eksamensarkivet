import { supabase } from "../lib/supabase";

export interface CreateCourseInput {
  id: string;
  code: string;
  title: string;
  faculty?: string | null;
  description?: string | null;
}

export interface UpdateCourseInput {
  id: string;
  code: string;
  title: string;
  faculty?: string | null;
  description?: string | null;
}

export function courseIdFromCode(code: string): string {
  return code.trim().toUpperCase();
}

export async function createCourseRecord(input: CreateCourseInput): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured");

  const { error } = await supabase.from("courses").insert({
    id: input.id,
    code: input.code.trim(),
    title: input.title.trim(),
    faculty: input.faculty?.trim() || null,
    description: input.description?.trim() || null,
  });

  if (error) throw new Error(error.message);
}

export async function updateCourseRecord(input: UpdateCourseInput): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured");

  const { error } = await supabase
    .from("courses")
    .update({
      code: input.code.trim(),
      title: input.title.trim(),
      faculty: input.faculty?.trim() || null,
      description: input.description?.trim() || null,
    })
    .eq("id", input.id);

  if (error) throw new Error(error.message);
}

export async function deleteCourseRecord(courseId: string): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured");

  const { error } = await supabase.from("courses").delete().eq("id", courseId);
  if (error) throw new Error(error.message);
}
