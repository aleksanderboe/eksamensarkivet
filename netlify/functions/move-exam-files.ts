import {
  createR2Client,
  getR2ConfigFromEnv,
  moveExamFileUrl,
} from "./lib/r2";
import { corsHeaders, jsonResponse, verifyAdminRequest } from "./lib/auth";

interface MoveExamFilesBody {
  examId?: string;
  toCourseId?: string;
  examFileUrl?: string | null;
  solutionFileUrl?: string | null;
  solutionFiles?: string[] | null;
}

export default async (request: Request): Promise<Response> => {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const user = await verifyAdminRequest(request);
  if (!user) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  try {
    const body = (await request.json()) as MoveExamFilesBody;
    const examId = String(body.examId ?? "").trim();
    const toCourseId = String(body.toCourseId ?? "").trim();

    if (!examId || !toCourseId) {
      return jsonResponse({ error: "examId and toCourseId are required" }, 400);
    }

    const config = getR2ConfigFromEnv();
    const client = createR2Client(config);

    let examFileUrl: string | undefined;
    if (body.examFileUrl) {
      examFileUrl = await moveExamFileUrl(
        client,
        config,
        body.examFileUrl,
        toCourseId,
        examId,
        "exam",
      );
    }

    let solutionFileUrl: string | null | undefined;
    if (body.solutionFileUrl) {
      solutionFileUrl = await moveExamFileUrl(
        client,
        config,
        body.solutionFileUrl,
        toCourseId,
        examId,
        "solution",
      );
    }

    let solutionFiles: string[] | undefined;
    if (body.solutionFiles?.length) {
      solutionFiles = await Promise.all(
        body.solutionFiles.map((url, index) =>
          moveExamFileUrl(
            client,
            config,
            url,
            toCourseId,
            examId,
            "solution",
            index + 1,
          ),
        ),
      );
    }

    return jsonResponse({
      examFileUrl,
      solutionFileUrl,
      solutionFiles,
    });
  } catch (err) {
    console.error("move-exam-files error:", err);
    const message = err instanceof Error ? err.message : "Move failed";
    return jsonResponse({ error: message }, 500);
  }
};
