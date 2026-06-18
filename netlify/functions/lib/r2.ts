import {
  CopyObjectCommand,
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
  type PutObjectCommandInput,
} from "@aws-sdk/client-s3";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

export function getR2ConfigFromEnv(): R2Config {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME;
  const publicUrl = process.env.R2_PUBLIC_URL;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !publicUrl) {
    throw new Error(
      "Missing R2 env vars: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL",
    );
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl: publicUrl.replace(/\/+$/, ""),
  };
}

export function createR2Client(config: R2Config): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

function toPublicUrl(config: R2Config, key: string): string {
  return `${config.publicUrl}/${key}`;
}

export async function uploadBuffer(
  client: S3Client,
  config: R2Config,
  key: string,
  body: Buffer,
  contentType = "application/pdf",
): Promise<string> {
  const input: PutObjectCommandInput = {
    Bucket: config.bucketName,
    Key: key,
    Body: body,
    ContentType: contentType,
  };

  await client.send(new PutObjectCommand(input));
  return toPublicUrl(config, key);
}

export function buildExamObjectKey(
  courseId: string,
  examId: string,
  kind: "exam" | "solution",
  part?: number,
): string {
  const suffix =
    kind === "solution" && part !== undefined
      ? `solution-${part}.pdf`
      : kind === "solution"
        ? "solution.pdf"
        : "exam.pdf";
  return `exams/${courseId}/${examId}/${suffix}`;
}

export function urlToR2Key(url: string, publicUrl: string): string | null {
  const base = publicUrl.replace(/\/+$/, "");
  if (url.startsWith(`${base}/`)) {
    return decodeURIComponent(url.slice(base.length + 1));
  }
  if (url.startsWith("/")) {
    return url.replace(/^\/+/, "");
  }
  try {
    return new URL(url).pathname.replace(/^\/+/, "");
  } catch {
    return null;
  }
}

function solutionPartFromKey(key: string): number | undefined {
  const match = key.match(/\/solution-(\d+)\.pdf$/i);
  return match ? Number(match[1]) : undefined;
}

async function copyObject(
  client: S3Client,
  config: R2Config,
  sourceKey: string,
  destKey: string,
): Promise<void> {
  if (sourceKey === destKey) return;

  await client.send(
    new CopyObjectCommand({
      Bucket: config.bucketName,
      CopySource: `${config.bucketName}/${encodeURIComponent(sourceKey).replace(/%2F/g, "/")}`,
      Key: destKey,
    }),
  );
}

async function deleteObject(
  client: S3Client,
  config: R2Config,
  key: string,
): Promise<void> {
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: key,
    }),
  );
}

export async function moveExamFileUrl(
  client: S3Client,
  config: R2Config,
  sourceUrl: string,
  toCourseId: string,
  examId: string,
  kind: "exam" | "solution",
  part?: number,
): Promise<string> {
  const sourceKey = urlToR2Key(sourceUrl, config.publicUrl);
  if (!sourceKey) {
    throw new Error(`Cannot resolve R2 key for URL: ${sourceUrl}`);
  }

  const resolvedPart = part ?? solutionPartFromKey(sourceKey);
  const destKey = buildExamObjectKey(toCourseId, examId, kind, resolvedPart);

  if (sourceKey === destKey) {
    return toPublicUrl(config, destKey);
  }

  await copyObject(client, config, sourceKey, destKey);
  await deleteObject(client, config, sourceKey);
  return toPublicUrl(config, destKey);
}
