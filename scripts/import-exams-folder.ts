import "dotenv/config";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from "node:fs";
import path from "node:path";
import {
  buildExamObjectKey,
  createR2Client,
  getR2ConfigFromEnv,
  uploadBuffer,
} from "../shared/r2";
import type { ExamType, Semester } from "../src/types";
import { normalizeSupabaseUrl } from "../src/lib/supabaseUrl";

const EXAMS_DIR = path.join(process.cwd(), "Exams");
const ARCHIVE_DIR = path.join(process.cwd(), "Exams", "_imported");
const SKIPPED_ALREADY_DIR = path.join(process.cwd(), "Exams", "_skipped", "already-in-db");
const SKIPPED_DUPLICATE_DIR = path.join(process.cwd(), "Exams", "_skipped", "duplicate");
const SOLUTION_ONLY_DIR = path.join(process.cwd(), "Exams", "_skipped", "solution-only");
const dryRun = process.argv.includes("--dry-run");

interface ImportPdf {
  filename: string;
  sourcePath: string;
  fromSolutionOnly: boolean;
}

function listImportPdfs(): ImportPdf[] {
  const results: ImportPdf[] = [];

  for (const name of readdirSync(EXAMS_DIR)) {
    if (!name.toLowerCase().endsWith(".pdf") || name.startsWith("_")) continue;
    results.push({
      filename: name,
      sourcePath: path.join(EXAMS_DIR, name),
      fromSolutionOnly: false,
    });
  }

  if (existsSync(SOLUTION_ONLY_DIR)) {
    for (const name of readdirSync(SOLUTION_ONLY_DIR)) {
      if (!name.toLowerCase().endsWith(".pdf")) continue;
      results.push({
        filename: name,
        sourcePath: path.join(SOLUTION_ONLY_DIR, name),
        fromSolutionOnly: true,
      });
    }
  }

  return results;
}

type FileRole = "exam" | "solution";

interface ParsedFile {
  filename: string;
  sourcePath: string;
  courseId: string;
  year: number;
  semester: Semester;
  examType: ExamType;
  role: FileRole;
  sortOrder: number;
  solutionInline?: boolean;
  skipReason?: string;
}

interface ExamBundle {
  id: string;
  courseId: string;
  year: number;
  semester: Semester;
  examType: ExamType;
  sortOrder: number;
  notes?: string;
  solutionInline?: boolean;
  exam?: ParsedFile;
  solution?: ParsedFile;
  slug?: string;
}


type CourseMeta = { code: string; title: string; description: string };

const COURSE_META: Record<string, CourseMeta> = {
  DAT220: {
    code: "DAT220",
    title: "Databaser",
    description: "Database systems, SQL, ER modeling, and relational design.",
  },
  DAT200: {
    code: "DAT200",
    title: "Algoritmer og datastrukturer",
    description: "Algorithms, data structures, and complexity analysis.",
  },
  DAT130: {
    code: "DAT130",
    title: "Database Systems",
    description: "Fundamentals of database management systems.",
  },
  DAT120: {
    code: "DAT120",
    title: "Web Programming",
    description: "Web development, HTTP, and server-side programming.",
  },
  DAT250: {
    code: "DAT250",
    title: "Software Engineering",
    description: "Software design, architecture, and engineering methods.",
  },
  DAT320: {
    code: "DAT320",
    title: "Operating Systems and System Programming",
    description: "Operating system concepts, concurrency, memory management, and systems programming.",
  },
  MAT200: {
    code: "MAT200",
    title: "Mathematical Methods 2",
    description: "Linear algebra, series, and differential equations.",
  },
  ELE130: {
    code: "ELE130",
    title: "Applied Mathematics and Physics in Robot Programming",
    description: "Mathematics and physics applied to robotics.",
  },
  ELE300: {
    code: "ELE300",
    title: "Signals and Systems",
    description: "Continuous and discrete signals, systems, and transforms.",
  },
};

const uisTitleCache = new Map<string, string | null>();

/** UiS course codes: 2–5 letters + 3 digits (e.g. ELE210, BØK255, BRV110). */
const NORWEGIAN_COURSE_CODE = /\b([A-ZØÅÆ]{2,5})\s*(\d{3})\b/i;

function normalizeCourseCode(raw: string): string {
  const match = raw.match(NORWEGIAN_COURSE_CODE);
  if (match) return `${match[1].toUpperCase()}${match[2]}`;
  return raw.replace(/\s+/g, "").toUpperCase();
}

const COURSE_CODE_PATTERN = /\b([A-ZØÅÆ]{2,5}\d{3})\b/i;

function extractCourseId(text: string): string | null {
  const konteMatch = text.match(/\bKonte-(DAT\d{3})\b/i);
  if (konteMatch) return konteMatch[1].toUpperCase();

  const spaced = text.match(NORWEGIAN_COURSE_CODE);
  if (spaced) return normalizeCourseCode(spaced[0]);

  const match = text.match(COURSE_CODE_PATTERN);
  if (match) return normalizeCourseCode(match[1]);

  if (/\bDATBAC\b/i.test(text)) return "DATBAC";
  if (/\bDA120\b/i.test(text)) return "DAT120";
  return null;
}

function extractYearAndSemester(text: string): { year: number; semester: Semester } | null {
  let match = text.match(/\b(H[øo]st|Host)\s*(20\d{2})\b/i);
  if (match) return { year: Number(match[2]), semester: "fall" };

  match = text.match(/\b(20\d{2})\s*(H[øo]st|Host)\b/i);
  if (match) return { year: Number(match[1]), semester: "fall" };

  match = text.match(/\b(V[åa]r|Vaar|Spring)\s*(20\d{2})\b/i);
  if (match) return { year: Number(match[2]), semester: "spring" };

  match = text.match(/\b(20\d{2})\s*(V[åa]r|Vaar|Spring)\b/i);
  if (match) return { year: Number(match[1]), semester: "spring" };

  match = text.match(
    /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(20\d{2})\b/i,
  );
  if (match) {
    const month = match[0].slice(0, 3).toLowerCase();
    const springMonths = new Set(["jan", "feb", "mar", "apr", "may", "jun"]);
    return {
      year: Number(match[1]),
      semester: springMonths.has(month) ? "spring" : "fall",
    };
  }

  match = text.match(
    /\b\d{1,2}\.?\s+(?:Jan(?:uar)?|Feb(?:ruar)?|Mar(?:s)?|Apr(?:il)?|May|Mai|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Okt(?:ober)?|Nov(?:ember)?|Des(?:ember)?|Dec(?:ember)?)\.?\s+(20\d{2})\b/i,
  );
  if (match) {
    const monthToken = match[0].toLowerCase();
    const fallMonths = /des|dec|nov|okt|oct|sep|aug/i;
    return {
      year: Number(match[1]),
      semester: fallMonths.test(monthToken) ? "fall" : "spring",
    };
  }

  const years = [...text.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1]));
  if (years.length > 0) {
    return { year: years[years.length - 1], semester: "spring" };
  }

  return null;
}

const STUDOCU_TITLE_COURSES: [RegExp, string][] = [
  [/^avtalerett\b/i, "BRV110"],
  [/økonomisk politikk og inflasjon/i, "BØK255"],
  [/økonomiske modeller og sentralbankrespons/i, "BØK255"],
  [/^biologi\s+eksamen/i, "BIO110"],
];

/** Studocu upload filenames: "BØK109 - Ordinær Eksamen ... 2021 - Studocu.pdf" */
function parseStudocuFilename(
  filename: string,
): Omit<ParsedFile, "sourcePath" | "filename"> | null {
  const raw = filename.replace(/\.pdf$/i, "");
  if (!/studocu/i.test(raw)) return null;

  const title = raw.replace(/\s*-\s*Studocu\s*$/i, "").trim();
  const base = normalizeFilenameBase(filename);
  const lower = base.toLowerCase();

  let role: FileRole = isSolutionFilename(lower) ? "solution" : "exam";
  let solutionInline = false;

  if (/questions and answers with key|preliminary answer key/i.test(title)) {
    role = "exam";
    solutionInline = true;
  }
  if (/forslag til l[øo]sning/i.test(lower)) {
    role = "solution";
  }

  let courseId = extractCourseId(title);

  if (!courseId) {
    const prefix = title.match(/^([A-ZØÅÆ]{2,5}\d{3})\s*[-–]/i);
    if (prefix) courseId = normalizeCourseCode(prefix[1]);
  }

  if (!courseId) {
    const finalExam = title.match(/^([A-ZØÅÆ]{2,5}\d{3})\s+Final Exam/i);
    if (finalExam) courseId = normalizeCourseCode(finalExam[1]);
  }

  if (!courseId) {
    for (const [pattern, code] of STUDOCU_TITLE_COURSES) {
      if (pattern.test(title) || pattern.test(base)) {
        courseId = code;
        break;
      }
    }
  }

  const when = extractYearAndSemester(title) ?? extractYearAndSemester(base);
  if (!courseId || !when) return null;

  const isResit = /\b(kont|resit|konte)\b/i.test(lower);
  const examType: ExamType = isResit ? "Resit" : "Ordinary";

  return {
    courseId,
    year: when.year,
    semester: when.semester,
    examType,
    role,
    sortOrder: examType === "Resit" ? 2 : 1,
    solutionInline,
  };
}

function parseUisPageTitle(html: string): string | null {
  const blockMatch = html.match(
    /id="block-uis-page-title"[\s\S]*?<h1[^>]*>\s*([\s\S]*?)\s*<\/h1>/i,
  );
  if (!blockMatch) return null;

  return blockMatch[1]
    .replace(/<[^>]+>/g, "")
    .replace(/\s*\([A-Z0-9]+\)\s*$/i, "")
    .trim() || null;
}

async function fetchUisCourseTitle(courseId: string): Promise<string | null> {
  if (uisTitleCache.has(courseId)) return uisTitleCache.get(courseId) ?? null;

  const urls = [
    `https://www.uis.no/en/course/${courseId}_1`,
    `https://www.uis.no/en/course/${courseId}`,
    `https://www.uis.no/nb/course/${courseId}_1`,
    `https://www.uis.no/nb/course/${courseId}`,
  ];

  for (const url of urls) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "exam-archive-import/1.0" },
      });
      if (!response.ok) continue;

      const html = await response.text();
      const title = parseUisPageTitle(html);
      if (title) {
        uisTitleCache.set(courseId, title);
        return title;
      }
    } catch {
      // try next URL
    }
  }

  uisTitleCache.set(courseId, null);
  return null;
}

async function ensureCourseMeta(courseId: string): Promise<CourseMeta> {
  if (COURSE_META[courseId]) return COURSE_META[courseId];

  const title = await fetchUisCourseTitle(courseId);
  const meta: CourseMeta = {
    code: courseId,
    title: title ?? courseId,
    description: title
      ? `Past exams for ${title} (${courseId}).`
      : `${courseId} past exams.`,
  };

  COURSE_META[courseId] = meta;
  if (title) {
    console.log(`  fetched course title: ${courseId} — ${title}`);
  } else {
    console.log(`  warn: could not fetch UiS title for ${courseId}, using code as title`);
  }

  return meta;
}

async function extractFirstPageText(filePath: string): Promise<string> {
  try {
    const data = new Uint8Array(readFileSync(filePath));
    const pdf = await pdfjsLib.getDocument({ data, useSystemFonts: true }).promise;
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();
    return content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
  } catch {
    return "";
  }
}

function fileHash(filePath: string): string {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function normalizeFilenameBase(filename: string): string {
  return filename
    .replace(/\.pdf$/i, "")
    .normalize("NFC")
    .replace(/_/g, " ");
}

function expandYear(raw: string): number {
  const value = Number(raw);
  if (value >= 100) return value;
  return value >= 70 ? 1900 + value : 2000 + value;
}

function inferBatchCourseId(filenames: string[], forFilename?: string): string | null {
  if (forFilename && extractCourseId(forFilename)) return null;

  const courses = new Set<string>();
  for (const filename of filenames) {
    const courseId =
      extractCourseId(filename) ?? extractCourseId(normalizeFilenameBase(filename));
    if (courseId) courses.add(courseId);
  }

  if (courses.size === 1) return [...courses][0];

  if (forFilename && /^ord-/i.test(forFilename) && filenames.some((f) => /dat250/i.test(f))) {
    return "DAT250";
  }

  return null;
}

function isSolutionFilename(lower: string): boolean {
  return (
    lower.includes("løsningsforslag") ||
    lower.includes("losningsforslag") ||
    /\bl[øo]sning\b/.test(lower) ||
    /\bsolution/.test(lower) ||
    lower.includes("-answers") ||
    lower.includes("-svar") ||
    /\bsvar\b/.test(lower) ||
    /answer key/.test(lower)
  );
}

function springOrdinary(
  courseId: string,
  year: number,
  role: FileRole,
  sortOrder = 1,
): Omit<ParsedFile, "sourcePath" | "filename"> {
  return { courseId, year, semester: "spring", examType: "Ordinary", role, sortOrder };
}

function springResit(
  courseId: string,
  year: number,
  role: FileRole,
): Omit<ParsedFile, "sourcePath" | "filename"> {
  return { courseId, year, semester: "spring", examType: "Resit", role, sortOrder: 2 };
}

function fallOrdinary(
  courseId: string,
  year: number,
  role: FileRole,
): Omit<ParsedFile, "sourcePath" | "filename"> {
  return { courseId, year, semester: "fall", examType: "Ordinary", role, sortOrder: 1 };
}

function fallResit(
  courseId: string,
  year: number,
  role: FileRole,
): Omit<ParsedFile, "sourcePath" | "filename"> {
  return { courseId, year, semester: "fall", examType: "Resit", role, sortOrder: 2 };
}

/** Mixed naming from various courses / upload batches */
function parseGenericExamFilename(
  filename: string,
  batchCourseId: string | null,
): Omit<ParsedFile, "sourcePath" | "filename"> | null {
  const raw = filename.replace(/\.pdf$/i, "");
  const base = normalizeFilenameBase(filename);
  const lower = base.toLowerCase();
  const role: FileRole = isSolutionFilename(lower) ? "solution" : "exam";

  if (/with-solution/i.test(raw)) {
    const courseId = extractCourseId(raw) ?? "MAT200";
    return {
      ...springOrdinary(courseId, 2024, "exam"),
      examType: "Practice exam",
      solutionInline: true,
    };
  }

  let match = raw.match(/^MAT200[_-]exam-(\d{4})(?:-solution)?$/i);
  if (match) return springOrdinary("MAT200", Number(match[1]), role);

  match = raw.match(/^DAT200_Exam_(\d{4})_(Fall|Spring)(?:_.*)?$/i);
  if (match) {
    const semester = match[2].toLowerCase() === "fall" ? "fall" : "spring";
    return {
      courseId: "DAT200",
      year: Number(match[1]),
      semester,
      examType: "Ordinary",
      role,
      sortOrder: 1,
    };
  }

  match = raw.match(/^DAT200_Exam_(\d{4})_resit$/i);
  if (match) {
    return fallResit("DAT200", Number(match[1]) - 1, role);
  }

  match = raw.match(/^Solution-(dec|mar)(\d{4})\s*-?\s*Exam$/i);
  if (match) {
    const y = Number(match[2]);
    if (match[1].toLowerCase() === "dec") return fallOrdinary("DAT200", y, "solution");
    return fallResit("DAT200", y - 1, "solution");
  }

  if (/^mock-exam$/i.test(raw)) {
    return {
      ...springOrdinary("MAT200", 2024, "exam"),
      examType: "Practice exam",
    };
  }

  if (/^Solutions for the mock exam/i.test(raw)) {
    return {
      ...springOrdinary("MAT200", 2023, "solution"),
      examType: "Practice exam",
    };
  }

  match = raw.match(/^ordinary-(\d{4})(?:-answers)?$/i);
  if (match) return fallOrdinary("DAT320", Number(match[1]), role);

  match = raw.match(/^konte-(\d{4})(?:-svar)?$/i);
  if (match) return fallResit("DAT320", Number(match[1]), role);

  match = base.match(/^eksamen (\d{4}) (ord|kont)/i);
  if (match) {
    const year = Number(match[1]);
    return match[2] === "kont"
      ? springResit("ELE130", year, "exam")
      : springOrdinary("ELE130", year, "exam");
  }

  match = base.match(/l[øo]sningsforslag ELE130 (\d{4}) (ord|kont)/i);
  if (match) {
    const year = Number(match[1]);
    return match[2] === "kont"
      ? springResit("ELE130", year, "solution")
      : springOrdinary("ELE130", year, "solution");
  }

  match = base.match(/^losningsforslag ord (\d{4})/i);
  if (match) return fallOrdinary("DAT200", Number(match[1]), "solution");

  match = base.match(/^l[øo]sning kont (\d{4})/i);
  if (match) return fallResit("DAT200", Number(match[1]) - 1, "solution");

  match = raw.match(/^proveeksamen_(\d{4})$/i);
  if (match) {
    return {
      ...springOrdinary("ELE130", Number(match[1]), "exam"),
      examType: "Practice exam",
    };
  }

  if (/l[øo]sningsforslag pr[øo]veeksamen/i.test(base)) {
    return {
      ...springOrdinary("ELE130", 2022, "solution"),
      examType: "Practice exam",
    };
  }

  if (/^final exam solution/i.test(base)) {
    return fallOrdinary("DAT200", 2022, "solution");
  }

  match = raw.match(/^DAT320[_-]?(\d{4})[_-]?fall$/i);
  if (match) return fallOrdinary("DAT320", Number(match[1]), role);

  return null;
}

/** Short UiB-style names: dat250-ord22, dat250-kont-for-23, ord-2019, DAT250-høst2019-løsningsforslag */
function parseCompactExamFilename(
  filename: string,
  batchCourseId: string | null,
): Omit<ParsedFile, "sourcePath" | "filename"> | null {
  const base = normalizeFilenameBase(filename);
  const lower = base.toLowerCase();
  const role: FileRole = isSolutionFilename(lower) ? "solution" : "exam";

  const courseId = extractCourseId(base) ?? batchCourseId;
  if (!courseId) return null;

  let match =
    base.match(/^dat(\d{3})-høst(\d{4})/i) ?? base.match(/^dat(\d{3})-host(\d{4})/i);
  if (match) {
    return fallOrdinary(`DAT${match[1]}`, Number(match[2]), role);
  }

  match = base.match(/^dat(\d{3})-ord-?(\d{2,4})/i);
  if (match) {
    return fallOrdinary(`DAT${match[1]}`, expandYear(match[2]), role);
  }

  match = base.match(/^dat(\d{3})-kont-for-(\d{2,4})/i);
  if (match) {
    return fallResit(`DAT${match[1]}`, expandYear(match[2]), role);
  }

  match = base.match(/^ord-(\d{2,4})/i);
  if (match) {
    return fallOrdinary(courseId, expandYear(match[1]), role);
  }

  return null;
}

/** UiB-style Norwegian exam filenames (DAT120 høst / kont etc.) */
function parseNorwegianExamFilename(filename: string): Omit<ParsedFile, "sourcePath" | "filename"> | null {
  const base = normalizeFilenameBase(filename);
  const lower = base.toLowerCase();

  const isSolution =
    lower.includes("løsningsforslag") || lower.includes("losningsforslag");
  const role: FileRole = isSolution ? "solution" : "exam";

  let courseId = extractCourseId(base);
  if (!courseId && /eksamensop[p]?gave/i.test(base) && /kont/i.test(base)) {
    courseId = "DAT120";
  }
  if (!courseId && lower.includes("kontinuasjon") && /\b20\d{2}\b/.test(base)) {
    courseId = "DAT120";
  }

  const yearMatch = base.match(/\b(20\d{2})\b/g);
  const eventYear = yearMatch ? Number(yearMatch[yearMatch.length - 1]) : 0;
  if (!courseId || !eventYear) return null;

  const isResit =
    lower.includes("kontinuasjon") ||
    /(?:^|\s)kont(?:_|[\s.])/.test(lower) ||
    lower.includes(" vinter ") ||
    lower.includes(" mars ");

  const isFall =
    lower.includes("høst") ||
    lower.includes("host") ||
    lower.includes("ord eksamen");

  if (isResit) {
    return {
      courseId,
      year: eventYear - 1,
      semester: "fall",
      examType: "Resit",
      role,
      sortOrder: 2,
    };
  }

  if (isFall || /^eksamensop[p]?gave/i.test(base)) {
    return {
      courseId,
      year: eventYear,
      semester: "fall",
      examType: "Ordinary",
      role,
      sortOrder: 1,
    };
  }

  return null;
}

function parseFromFilename(
  filename: string,
  batchCourseId: string | null = null,
): Omit<ParsedFile, "sourcePath" | "filename"> | null {
  const studocu = parseStudocuFilename(filename);
  if (studocu) return studocu;

  const generic = parseGenericExamFilename(filename, batchCourseId);
  if (generic) return generic;

  const compact = parseCompactExamFilename(filename, batchCourseId);
  if (compact) return compact;

  const norwegian = parseNorwegianExamFilename(filename);
  if (norwegian) return norwegian;

  const base = filename.replace(/\.pdf$/i, "");

  if (/^SS\d{4}(v|kont)$/i.test(base)) {
    const year = Number(base.slice(2, 6));
    const isResit = base.endsWith("kont");
    return {
      courseId: "ELE300",
      year,
      semester: "spring",
      examType: isResit ? "Resit" : "Ordinary",
      role: "exam",
      sortOrder: isResit ? 2 : 1,
    };
  }

  // Lf2013kont is ELE300 Signaler og systemer (handwritten scan), not DAT220
  if (/^Lf2013kont$/i.test(base)) {
    return {
      courseId: "ELE300",
      year: 2013,
      semester: "spring",
      examType: "Resit",
      role: "exam",
      sortOrder: 2,
    };
  }

  if (/^Lf\d{4}(v|kont)$/i.test(base)) {
    const year = Number(base.slice(2, 6));
    const isResit = base.endsWith("kont");
    return {
      courseId: "DAT220",
      year,
      semester: "spring",
      examType: isResit ? "Resit" : "Ordinary",
      role: "exam",
      sortOrder: isResit ? 2 : 1,
    };
  }

  if (/^LF_EKSAMEN_DAT220/i.test(base)) {
    const year = Number(base.match(/(\d{4})/)?.[1] ?? 0);
    const isResit = /kont/i.test(base);
    return {
      courseId: "DAT220",
      year,
      semester: "spring",
      examType: isResit ? "Resit" : "Ordinary",
      role: "solution",
      sortOrder: isResit ? 2 : 1,
    };
  }

  if (/^DAT220 Spring (\d{4}) Exam$/i.test(base)) {
    const year = Number(base.match(/(\d{4})/)?.[1]);
    return {
      courseId: "DAT220",
      year,
      semester: "spring",
      examType: "Ordinary",
      role: "exam",
      sortOrder: 1,
    };
  }

  if (/^DAT220_eksamen(\d{4})$/i.test(base)) {
    const year = Number(base.match(/(\d{4})/)?.[1]);
    return {
      courseId: "DAT220",
      year,
      semester: "spring",
      examType: "Ordinary",
      role: "exam",
      sortOrder: 1,
    };
  }

  if (/^DAT220_(\d{4})_solutions$/i.test(base)) {
    const year = Number(base.match(/(\d{4})/)?.[1]);
    return {
      courseId: "DAT220",
      year,
      semester: "spring",
      examType: "Ordinary",
      role: "solution",
      sortOrder: 1,
    };
  }

  if (/^dat220-(\d{4})-Solutions$/i.test(base)) {
    const year = Number(base.match(/(\d{4})/)?.[1]);
    return {
      courseId: "DAT220",
      year,
      semester: "spring",
      examType: "Ordinary",
      role: "solution",
      sortOrder: 1,
    };
  }

  if (/^Exam_(\d{4})$/i.test(base)) {
    const year = Number(base.match(/(\d{4})/)?.[1]);
    const role: FileRole = year >= 2020 ? "exam" : "solution";
    return {
      courseId: "DAT220",
      year,
      semester: "spring",
      examType: "Ordinary",
      role,
      sortOrder: 1,
    };
  }

  if (/^Exam_Review_(\d{4})$/i.test(base)) {
    const year = Number(base.match(/(\d{4})/)?.[1]);
    return {
      courseId: "DAT220",
      year,
      semester: "spring",
      examType: "Practice exam",
      role: "exam",
      sortOrder: 1,
    };
  }

  if (/^SampleExam_(\d{4})_Solution$/i.test(base)) {
    const year = Number(base.match(/(\d{4})/)?.[1]);
    return {
      courseId: "DAT220",
      year,
      semester: "spring",
      examType: "Practice exam",
      role: "exam",
      sortOrder: 2,
      solutionInline: true,
    };
  }

  if (/^DAT130-26eksamen$/i.test(base)) {
    return {
      courseId: "DAT130",
      year: 2026,
      semester: "spring",
      examType: "Ordinary",
      role: "exam",
      sortOrder: 1,
    };
  }

  if (/^Exam_DAT200_10-12-2021-solutions$/i.test(base)) {
    return {
      courseId: "DAT200",
      year: 2021,
      semester: "fall",
      examType: "Resit",
      role: "solution",
      sortOrder: 2,
    };
  }

  if (/^LF_konte_vinter_(\d{4})$/i.test(base)) {
    const year = Number(base.match(/(\d{4})/)?.[1]);
    return {
      courseId: "DAT200",
      year,
      semester: "spring",
      examType: "Resit",
      role: "solution",
      sortOrder: 2,
    };
  }

  return null;
}

async function parseFromPdfText(
  filePath: string,
  filename: string,
): Promise<Omit<ParsedFile, "sourcePath" | "filename"> | null> {
  const text = await extractFirstPageText(filePath);
  if (!text.trim()) return null;

  const lower = text.toLowerCase();
  const courseMatch =
    text.match(/\bEKSAMEN I:\s*(?:BID190\/)?([A-ZØÅÆ]{2,5}\s*\d{3}|BIE\s*250)\b/i) ??
    text.match(/\((?:[A-ZØÅÆ]{2,5}\s*\d{3})\)/i) ??
    text.match(/\bCourse code:\s*([A-ZØÅÆ]{2,5}\s*\d{3})/i) ??
    text.match(NORWEGIAN_COURSE_CODE) ??
    text.match(/\bKey_Solution_Dat220_Spring_(\d{4})\b/i);

  let courseId = courseMatch?.[1]
    ? normalizeCourseCode(String(courseMatch[1]))
    : "";
  if (courseId === "BIE250") courseId = "ELE300";

  if (!courseId) courseId = extractCourseId(filename) ?? extractCourseId(text) ?? "";
  if (!courseId && /dat220/i.test(filename)) courseId = "DAT220";

  const when =
    extractYearAndSemester(text) ??
    extractYearAndSemester(filename);
  let year = when?.year ?? 0;

  const yearMatch =
    text.match(/\bYear and semester:\s*(\d{4})/i) ??
    text.match(/\b(?:Spring|Vår|Vaar|V-|H[øo]st)[- ]?(\d{2,4})\b/i) ??
    text.match(/\bDATO:\s*\d+\.\s*\w+\s*,?\s*(\d{4})\b/i) ??
    text.match(/\b(\d{4})[-/]\d{2}[-/]\d{2}\b/);
  if (!year && yearMatch) {
    const yearRaw = yearMatch[1];
    year = yearRaw ? Number(yearRaw) : 0;
    if (year < 100) year += 2000;
  }
  if (!year) {
    const fallbackYear = text.match(/\b(\d{4})\b/);
    year = fallbackYear ? Number(fallbackYear[1]) : 0;
  }

  const isSolution =
    isSolutionFilename(filename.toLowerCase()) ||
    /\bforslag til l[øo]sning\b/i.test(text) ||
    /\bløsningsforslag\b/i.test(text) ||
    /\bpreliminary answer key\b/i.test(text) ||
    /\bsolution\b/i.test(text) ||
    /\bkey_solution\b/i.test(text);
  const isResit =
    /\bkont(?:e|-)?\b/i.test(text) ||
    /\bkontinuation\b/i.test(lower) ||
    /\bkontinuasjon/i.test(lower) ||
    /\bresit\b/i.test(lower);
  const isFall =
    /\bhøst\b/i.test(text) ||
    /\bhost\b/i.test(text) ||
    /\bfall\b/i.test(lower);
  const isPractice =
    /\bpractice\b/i.test(lower) ||
    /\bsample exam\b/i.test(lower) ||
    /\bexam review\b/i.test(lower) ||
    /\bmock exam\b/i.test(lower) ||
    /\bproveeksamen\b/i.test(lower);

  if (!courseId || !year) return null;

  let examType: ExamType = "Ordinary";
  if (isPractice) examType = "Practice exam";
  else if (isResit) examType = "Resit";

  const role: FileRole = isSolution ? "solution" : "exam";

  let semester: Semester = when?.semester ?? "spring";
  let examYear = year;
  if (isFall && !isResit) {
    semester = "fall";
  } else if (isResit && (isFall || /vinter|mars/i.test(text))) {
    semester = "fall";
    examYear = /vinter\s*(\d{4})|mars\s*(\d{4})/i.test(text)
      ? year - 1
      : year;
  } else if (when) {
    semester = when.semester;
  }

  return {
    courseId,
    year: examYear,
    semester,
    examType,
    role,
    sortOrder: examType === "Resit" ? 2 : examType === "Practice exam" ? 1 : 1,
    solutionInline: examType === "Practice exam" && /\bsolution\b/i.test(lower),
  };
}

function bundleId(bundle: Omit<ExamBundle, "id" | "exam" | "solution">): string {
  if (bundle.examType === "Resit") {
    if (bundle.semester === "fall") {
      return `${bundle.courseId}-${bundle.year}-fall-resit`;
    }
    return `${bundle.courseId}-${bundle.year}-resit`;
  }
  if (bundle.examType === "Practice exam") {
    if (bundle.sortOrder === 2) return `${bundle.courseId}-${bundle.year}-practice-sample`;
    if (bundle.exam?.filename.toLowerCase().includes("review")) {
      return `${bundle.courseId}-${bundle.year}-review`;
    }
    return `${bundle.courseId}-${bundle.year}-practice`;
  }
  if (bundle.courseId === "ELE300") {
    if (bundle.examType === "Resit") return `${bundle.courseId}-${bundle.year}-resit`;
    return `${bundle.courseId}-${bundle.year}-spring`;
  }
  if (bundle.semester === "fall" && bundle.courseId === "DAT320") {
    return `${bundle.courseId}-${bundle.year}-fall-ordinary`;
  }
  if (
    bundle.semester === "spring" &&
    bundle.examType === "Ordinary" &&
    (bundle.courseId.startsWith("ELE") || bundle.courseId.startsWith("IND"))
  ) {
    return `${bundle.courseId}-${bundle.year}-ordinary`;
  }
  return `${bundle.courseId}-${bundle.year}-${bundle.semester}`;
}

function prepareBundleForImport(bundle: ExamBundle): ExamBundle {
  if (bundle.exam || !bundle.solution) return bundle;

  const solName = bundle.solution.filename.toLowerCase();
  if (
    /forslag til l[øo]sning/i.test(solName) ||
    (bundle.solution.role === "solution" &&
      !/with.?solution|questions and answers/i.test(solName))
  ) {
    return bundle;
  }

  return {
    ...bundle,
    exam: bundle.solution,
    solution: undefined,
    solutionInline: true,
  };
}

function uniqueArchivePath(dir: string, filename: string): string {
  let dest = path.join(dir, filename);
  if (!existsSync(dest)) return dest;

  const extension = path.extname(filename);
  const base = path.basename(filename, extension);
  let index = 2;
  while (existsSync(path.join(dir, `${base}-${index}${extension}`))) {
    index += 1;
  }
  return path.join(dir, `${base}-${index}${extension}`);
}

function archiveParsedFile(file: ParsedFile, destDir: string, reason: string): void {
  if (!existsSync(file.sourcePath)) return;

  if (dryRun) {
    console.log(`  [dry-run] archive ${file.filename} -> ${path.basename(destDir)}/ (${reason})`);
    return;
  }

  mkdirSync(destDir, { recursive: true });
  renameSync(file.sourcePath, uniqueArchivePath(destDir, file.filename));
}

function archiveBundleFiles(bundle: ExamBundle, destDir: string, reason: string): void {
  const seen = new Set<string>();
  for (const file of [bundle.exam, bundle.solution]) {
    if (!file || seen.has(file.sourcePath)) continue;
    seen.add(file.sourcePath);
    archiveParsedFile(file, destDir, reason);
  }
}

function bundleKey(file: ParsedFile): string {
  return [
    file.courseId,
    file.year,
    file.semester,
    file.examType,
    file.sortOrder,
  ].join("|");
}

async function classifyFile(
  sourcePath: string,
  filename: string,
  batchCourseId: string | null,
): Promise<ParsedFile | null> {
  let meta = parseFromFilename(filename, batchCourseId);

  if (meta && /studocu/i.test(filename) && meta.role === "exam") {
    const text = await extractFirstPageText(sourcePath);
    if (/\bforslag til l[øo]sning\b/i.test(text)) {
      meta = { ...meta, role: "solution", solutionInline: false };
    }
  }

  if (!meta) {
    meta = (await parseFromPdfText(sourcePath, filename)) ?? undefined;
  }

  if (!meta) return null;

  return {
    filename,
    sourcePath,
    ...meta,
  };
}

function buildBundles(files: ParsedFile[]): ExamBundle[] {
  const map = new Map<string, ExamBundle>();

  for (const file of files) {
    if (file.skipReason) continue;

    const key = bundleKey(file);
    const existing = map.get(key) ?? {
      id: "",
      courseId: file.courseId,
      year: file.year,
      semester: file.semester,
      examType: file.examType,
      sortOrder: file.sortOrder,
      notes: file.examType === "Resit" ? "Resit" : file.examType,
      solutionInline: file.solutionInline,
    };

    if (file.role === "exam") {
      if (existing.exam) {
        file.skipReason = `Duplicate exam for ${key} (keeping ${existing.exam.filename})`;
        continue;
      }
      existing.exam = file;
      if (file.solutionInline) existing.solutionInline = true;
    } else {
      if (existing.solution) {
        file.skipReason = `Duplicate solution for ${key} (keeping ${existing.solution.filename})`;
        continue;
      }
      existing.solution = file;
    }

    existing.id = bundleId(existing);
    map.set(key, existing);
  }

  return [...map.values()];
}

function dedupeSolutionFiles(files: ParsedFile[]): void {
  const byHash = new Map<string, ParsedFile>();
  for (const file of files) {
    if (file.role !== "solution") continue;
    const hash = fileHash(file.sourcePath);
    const prev = byHash.get(hash);
    if (prev) {
      file.skipReason = `Duplicate content of ${prev.filename}`;
    } else {
      byHash.set(hash, file);
    }
  }
}

async function main() {
  const url = normalizeSupabaseUrl(
    process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "",
  );
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing Supabase credentials in .env");
  }

  const supabase = createClient(url, serviceKey);
  const r2Config = getR2ConfigFromEnv();
  const r2 = createR2Client(r2Config);

  const { data: existingCourses } = await supabase.from("courses").select("id");
  const { data: existingExams } = await supabase
    .from("exams")
    .select("id,course_id,year,semester,notes,solution_file_url,exam_file_url");

  const existingCourseIds = new Set((existingCourses ?? []).map((c) => c.id));
  const existingExamIds = new Set((existingExams ?? []).map((e) => e.id));
  const existingExamById = new Map((existingExams ?? []).map((e) => [e.id, e]));

  const importPdfs = listImportPdfs();
  const filenames = importPdfs.map((file) => file.filename);
  const batchCourseId = inferBatchCourseId(filenames);

  const parsed: ParsedFile[] = [];
  for (const file of importPdfs.sort((a, b) => a.filename.localeCompare(b.filename))) {
    const classified = await classifyFile(
      file.sourcePath,
      file.filename,
      inferBatchCourseId(filenames, file.filename) ?? batchCourseId,
    );
    if (!classified) {
      console.log(`  ? Skipped (unrecognized): ${file.filename}`);
      continue;
    }
    parsed.push(classified);
  }

  dedupeSolutionFiles(parsed);

  const bundles = buildBundles(parsed.filter((f) => !f.skipReason));
  const skippedFiles = parsed.filter((f) => f.skipReason);

  const newCourseIds = [
    ...new Set(
      bundles
        .map((b) => b.courseId)
        .filter((id) => !COURSE_META[id] && !existingCourseIds.has(id)),
    ),
  ];
  if (newCourseIds.length > 0) {
    console.log(`Looking up ${newCourseIds.length} new course(s) on uis.no...`);
    await Promise.all(newCourseIds.map((id) => ensureCourseMeta(id)));
  }

  console.log(`\nFound ${importPdfs.length} PDFs -> ${bundles.length} exam bundles\n`);

  mkdirSync(ARCHIVE_DIR, { recursive: true });

  let added = 0;
  let updated = 0;
  let skipped = 0;
  let archived = 0;

  const markArchived = (count: number) => {
    archived += count;
  };

  const countBundleFiles = (bundle: ExamBundle): number => {
    const paths = new Set<string>();
    if (bundle.exam) paths.add(bundle.exam.sourcePath);
    if (bundle.solution) paths.add(bundle.solution.sourcePath);
    return paths.size;
  };

  for (const bundle of bundles.sort((a, b) =>
    a.courseId.localeCompare(b.courseId) || a.year - b.year || a.id.localeCompare(b.id),
  )) {
    const prepared = prepareBundleForImport(bundle);
    const existing = existingExamById.get(prepared.id);

    if (existing && !prepared.exam && prepared.solution) {
      if (existing.solution_file_url) {
        console.log(`  skip ${bundle.id}: already has solution`);
        archiveParsedFile(prepared.solution, SKIPPED_ALREADY_DIR, "already has solution");
        markArchived(1);
        skipped += 1;
        continue;
      }

      const solutionBuffer = readFileSync(prepared.solution.sourcePath);
      const solutionKey = buildExamObjectKey(prepared.courseId, prepared.id, "solution");
      console.log(`${dryRun ? "[dry-run] " : ""}update ${prepared.id}: add solution`);

      if (!dryRun) {
        const solutionUrl = await uploadBuffer(r2, r2Config, solutionKey, solutionBuffer);
        await supabase
          .from("exams")
          .update({ solution_file_url: solutionUrl })
          .eq("id", prepared.id);

        const renamed = `${prepared.id}-solution.pdf`;
        renameSync(prepared.solution.sourcePath, path.join(ARCHIVE_DIR, renamed));
      }
      updated += 1;
      continue;
    }

    if (!prepared.exam) {
      console.log(
        `  skip ${prepared.id}: no exam PDF (${prepared.solution?.filename ?? "unknown"})`,
      );
      if (prepared.solution) {
        archiveParsedFile(
          prepared.solution,
          SOLUTION_ONLY_DIR,
          "solution without matching exam",
        );
        markArchived(1);
      }
      skipped += 1;
      continue;
    }

    if (existing) {
      if (prepared.solution && !existing.solution_file_url && !prepared.solutionInline) {
        const solutionBuffer = readFileSync(prepared.solution.sourcePath);
        const solutionKey = buildExamObjectKey(prepared.courseId, prepared.id, "solution");
        console.log(`${dryRun ? "[dry-run] " : ""}update ${prepared.id}: add solution`);

        if (!dryRun) {
          const solutionUrl = await uploadBuffer(r2, r2Config, solutionKey, solutionBuffer);
          await supabase
            .from("exams")
            .update({ solution_file_url: solutionUrl })
            .eq("id", prepared.id);

          renameSync(
            prepared.solution.sourcePath,
            path.join(ARCHIVE_DIR, `${prepared.id}-solution.pdf`),
          );
          if (prepared.exam && prepared.exam.sourcePath !== prepared.solution.sourcePath) {
            try {
              renameSync(
                prepared.exam.sourcePath,
                path.join(ARCHIVE_DIR, `${prepared.id}-exam.pdf`),
              );
            } catch {
              // exam file may already be archived
            }
          }
        }
        updated += 1;
        continue;
      }

      console.log(`  skip ${prepared.id}: already in database`);
      archiveBundleFiles(bundle, SKIPPED_ALREADY_DIR, "already in database");
      markArchived(countBundleFiles(bundle));
      skipped += 1;
      continue;
    }

    if (!COURSE_META[prepared.courseId] && !existingCourseIds.has(prepared.courseId)) {
      await ensureCourseMeta(prepared.courseId);
    }

    const combinedPdf = prepared.solutionInline && !prepared.solution;
    console.log(
      `${dryRun ? "[dry-run] " : ""}add ${prepared.id} (${prepared.examType})` +
        `${prepared.solution ? " + solution" : ""}` +
        `${combinedPdf ? " [questions + solutions in one PDF]" : ""}` +
        `${prepared.solutionInline && !combinedPdf ? " [inline solutions]" : ""}`,
    );

    if (dryRun) {
      added += 1;
      continue;
    }

    if (!existingCourseIds.has(prepared.courseId)) {
      const meta = COURSE_META[prepared.courseId];
      const { error } = await supabase.from("courses").insert({
        id: prepared.courseId,
        code: meta.code,
        title: meta.title,
        faculty: null,
        description: meta.description,
      });
      if (error) throw new Error(`Course ${prepared.courseId}: ${error.message}`);
      existingCourseIds.add(prepared.courseId);
    }

    const examBuffer = readFileSync(prepared.exam!.sourcePath);
    const examKey = buildExamObjectKey(prepared.courseId, prepared.id, "exam");
    const examUrl = await uploadBuffer(r2, r2Config, examKey, examBuffer);

    let solutionUrl: string | null = null;
    if (prepared.solution && !prepared.solutionInline) {
      const solutionBuffer = readFileSync(prepared.solution.sourcePath);
      const solutionKey = buildExamObjectKey(prepared.courseId, prepared.id, "solution");
      solutionUrl = await uploadBuffer(r2, r2Config, solutionKey, solutionBuffer);
    }

    const notes =
      prepared.examType === "Practice exam"
        ? prepared.exam?.filename.toLowerCase().includes("review")
          ? "Exam review"
          : "Practice exam"
        : prepared.examType === "Ordinary" && prepared.sortOrder === 1
          ? null
          : prepared.notes ?? prepared.examType;

    const { error: examError } = await supabase.from("exams").insert({
      id: prepared.id,
      course_id: prepared.courseId,
      year: prepared.year,
      semester: prepared.semester,
      exam_file_url: examUrl,
      solution_file_url: solutionUrl,
      solution_inline: prepared.solutionInline ?? false,
      notes,
      sort_order: prepared.sortOrder,
    });
    if (examError) throw new Error(`Exam ${prepared.id}: ${examError.message}`);

    const publicDir = path.join(
      process.cwd(),
      "public",
      "exams",
      prepared.courseId,
      prepared.id,
    );
    mkdirSync(publicDir, { recursive: true });
    copyFileSync(prepared.exam!.sourcePath, path.join(publicDir, "exam.pdf"));
    if (prepared.solution && !prepared.solutionInline) {
      copyFileSync(prepared.solution.sourcePath, path.join(publicDir, "solution.pdf"));
    }

    renameSync(prepared.exam!.sourcePath, path.join(ARCHIVE_DIR, `${prepared.id}-exam.pdf`));
    if (prepared.solution) {
      renameSync(
        prepared.solution.sourcePath,
        path.join(ARCHIVE_DIR, `${prepared.id}-solution.pdf`),
      );
    }

    added += 1;
  }

  for (const file of skippedFiles) {
    console.log(`  dup skip file: ${file.filename} (${file.skipReason})`);
    archiveParsedFile(file, SKIPPED_DUPLICATE_DIR, file.skipReason ?? "duplicate");
    markArchived(1);
  }

  const remaining = readdirSync(EXAMS_DIR).filter(
    (name) => name.toLowerCase().endsWith(".pdf") && !name.startsWith("_"),
  );
  console.log(
    `\nDone. Added ${added}, updated ${updated}, skipped ${skipped}, archived ${archived}. Remaining in Exams/: ${remaining.length}`,
  );
  if (remaining.length) {
    console.log("Remaining:", remaining.join(", "));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
