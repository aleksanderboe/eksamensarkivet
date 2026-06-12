export type Semester = "spring" | "fall";

export const EXAM_TYPES = ["Ordinary", "Resit", "Practice exam"] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
export const DEFAULT_EXAM_TYPE: ExamType = "Ordinary";

export interface Exam {
  id: string;
  year: number;
  semester: Semester;
  /** Path relative to /public, e.g. /exams/MAT200/2023-spring/exam.pdf */
  examFile: string;
  /** Separate solution PDF, if available */
  solutionFile?: string;  
  /** Multiple solution PDFs (e.g. scanned parts) */
  solutionFiles?: string[];
  /** Solution is included in the exam PDF itself */
  solutionInline?: boolean;
  notes?: string;
  /** Tie-breaker when multiple exams share year and semester (higher sorts first) */
  order?: number;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  faculty?: string;
  description?: string;
  exams: Exam[];
}

export function examLabel(exam: Exam): string {
  const sem = exam.semester === "spring" ? "Spring" : "Fall";
  return `${exam.year}, ${sem}`;
}

export function examSortKey(exam: Exam): number {
  const semOffset = exam.semester === "spring" ? 0 : 1;
  const order = exam.order ?? 0;
  return exam.year * 100 + semOffset * 10 + order;
}

export function solutionPaths(exam: Exam): string[] {
  if (exam.solutionFiles?.length) return exam.solutionFiles;
  if (exam.solutionFile) return [exam.solutionFile];
  return [];
}

export function hasSolution(exam: Exam): boolean {
  return solutionPaths(exam).length > 0 || Boolean(exam.solutionInline);
}

export function isExamType(value: string): value is ExamType {
  return (EXAM_TYPES as readonly string[]).includes(value);
}

/** Map stored notes (including legacy free-text) to a standard exam type. */
export function normalizeExamType(notes?: string | null): ExamType {
  if (!notes?.trim()) return DEFAULT_EXAM_TYPE;
  if (isExamType(notes)) return notes;

  const lower = notes.toLowerCase();
  if (lower.includes("resit") || lower.includes("kont")) return "Resit";
  if (lower.includes("practice") || lower.includes("prøve") || lower.includes("prove")) {
    return "Practice exam";
  }
  if (lower.includes("ordinary") || lower.includes("ord")) return "Ordinary";

  return DEFAULT_EXAM_TYPE;
}

/** Subtitle for exam lists — omits the default "Ordinary" type. */
export function examExtraNotes(exam: Exam): string | undefined {
  const type = normalizeExamType(exam.notes);
  if (type !== DEFAULT_EXAM_TYPE) return type;

  const raw = exam.notes?.trim();
  if (raw && !isExamType(raw)) return raw;

  return undefined;
}
