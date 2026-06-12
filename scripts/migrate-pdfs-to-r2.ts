import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import {
  createR2Client,
  getR2ConfigFromEnv,
  localPathFromPublicUrl,
  toPublicUrl,
  toR2Key,
  uploadLocalPdf,
} from "../shared/r2";
import { normalizeSupabaseUrl } from "../src/lib/supabaseUrl";

const url = normalizeSupabaseUrl(
  process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "",
);
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing Supabase URL and SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, serviceKey);
const publicRoot = path.join(process.cwd(), "public");
const dryRun = process.argv.includes("--dry-run");

type ExamRow = {
  id: string;
  course_id: string;
  exam_file_url: string;
  solution_file_url: string | null;
  solution_files: string[] | null;
};

async function uploadIfLocal(fileUrl: string): Promise<string> {
  if (!fileUrl.startsWith("/")) {
    return fileUrl;
  }

  const localPath = localPathFromPublicUrl(publicRoot, fileUrl);
  const key = toR2Key(fileUrl);

  if (dryRun) {
    console.log(`  [dry-run] would upload ${localPath} -> ${key}`);
    return toPublicUrl(getR2ConfigFromEnv(), key);
  }

  const config = getR2ConfigFromEnv();
  const client = createR2Client(config);
  return uploadLocalPdf(client, config, localPath, key);
}

async function migrateExam(exam: ExamRow) {
  console.log(`Exam ${exam.id}`);

  const examUrl = await uploadIfLocal(exam.exam_file_url);
  let solutionUrl = exam.solution_file_url;
  let solutionFiles = exam.solution_files;

  if (exam.solution_file_url?.startsWith("/")) {
    solutionUrl = await uploadIfLocal(exam.solution_file_url);
  }

  if (exam.solution_files?.length) {
    solutionFiles = [];
    for (const fileUrl of exam.solution_files) {
      solutionFiles.push(await uploadIfLocal(fileUrl));
    }
  }

  if (dryRun) return;

  const { error } = await supabase
    .from("exams")
    .update({
      exam_file_url: examUrl,
      solution_file_url: solutionUrl,
      solution_files: solutionFiles,
    })
    .eq("id", exam.id);

  if (error) throw new Error(`${exam.id}: ${error.message}`);
}

async function main() {
  getR2ConfigFromEnv();

  const { data: exams, error } = await supabase.from("exams").select("*");
  if (error) throw new Error(error.message);

  const localExams = ((exams ?? []) as ExamRow[]).filter(
    (e) =>
      e.exam_file_url.startsWith("/") ||
      e.solution_file_url?.startsWith("/") ||
      e.solution_files?.some((f) => f.startsWith("/")),
  );

  console.log(
    `${dryRun ? "Dry run: " : ""}Migrating ${localExams.length} exams to R2...`,
  );

  for (const exam of localExams) {
    await migrateExam(exam);
  }

  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
