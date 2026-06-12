import {
  PutObjectCommand,
  S3Client,
  type PutObjectCommandInput,
} from "@aws-sdk/client-s3";
import { readFile } from "node:fs/promises";
import path from "node:path";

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

/** Turn `/exams/MAT200/foo.pdf` into `exams/MAT200/foo.pdf` */
export function toR2Key(filePath: string): string {
  return filePath.replace(/^\/+/, "");
}

export function toPublicUrl(config: R2Config, key: string): string {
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

export async function uploadLocalPdf(
  client: S3Client,
  config: R2Config,
  localPath: string,
  key: string,
): Promise<string> {
  const body = await readFile(localPath);
  return uploadBuffer(client, config, key, body);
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

export function localPathFromPublicUrl(publicRoot: string, url: string): string {
  if (!url.startsWith("/")) {
    throw new Error(`Expected local path URL, got: ${url}`);
  }
  return path.join(publicRoot, url);
}
