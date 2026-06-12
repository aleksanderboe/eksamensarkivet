import {
  buildExamObjectKey,
  createR2Client,
  getR2ConfigFromEnv,
  uploadBuffer,
} from "./lib/r2";
import { corsHeaders, jsonResponse, verifyAdminRequest } from "./lib/auth";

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
    const formData = await request.formData();
    const file = formData.get("file");
    const courseId = String(formData.get("courseId") ?? "").trim();
    const examId = String(formData.get("examId") ?? "").trim();
    const kind = String(formData.get("kind") ?? "exam").trim();

    if (!(file instanceof File)) {
      return jsonResponse({ error: "Missing PDF file" }, 400);
    }

    if (!courseId || !examId) {
      return jsonResponse({ error: "courseId and examId are required" }, 400);
    }

    if (kind !== "exam" && kind !== "solution") {
      return jsonResponse({ error: "kind must be exam or solution" }, 400);
    }

    if (file.type !== "application/pdf") {
      return jsonResponse({ error: "Only PDF files are allowed" }, 400);
    }

    const partRaw = formData.get("part");
    const part =
      partRaw !== null && partRaw !== "" ? Number(partRaw) : undefined;

    const config = getR2ConfigFromEnv();
    const client = createR2Client(config);
    const key = buildExamObjectKey(
      courseId,
      examId,
      kind,
      Number.isFinite(part) ? part : undefined,
    );
    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await uploadBuffer(client, config, key, buffer);

    return jsonResponse({ url, key });
  } catch (err) {
    console.error("upload-pdf error:", err);
    const message = err instanceof Error ? err.message : "Upload failed";
    return jsonResponse({ error: message }, 500);
  }
};
