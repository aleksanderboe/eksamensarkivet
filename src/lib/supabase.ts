import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { normalizeSupabaseUrl } from "./supabaseUrl";

const url = import.meta.env.VITE_SUPABASE_URL
  ? normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL)
  : undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!)
  : null;

export type DbCourse = {
  id: string;
  code: string;
  title: string;
  faculty: string | null;
  description: string | null;
};

export type DbExam = {
  id: string;
  course_id: string;
  year: number;
  semester: "spring" | "fall";
  exam_file_url: string;
  solution_file_url: string | null;
  solution_files: string[] | null;
  solution_inline: boolean;
  notes: string | null;
  sort_order: number;
};
