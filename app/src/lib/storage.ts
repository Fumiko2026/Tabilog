import { randomUUID } from "node:crypto";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// 写真の保存先(S3)とのやりとり。
// 本番はAWSのS3(EC2のIAMロールで認証)、ローカルはRustFS(S3互換)につなぐ。環境変数で切り替える。
// 写真は、アプリのサーバーを通さず、ブラウザから直接アップロードする(署名つきPOST)。

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 1枚5MBまで
const UPLOAD_TICKET_SECONDS = 10 * 60;
const VIEW_URL_SECONDS = 2 * 60 * 60;
const HOUR_MS = 60 * 60 * 1000;

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export class UnsupportedMediaTypeError extends Error {
  constructor() {
    super("jpeg・png・webp の写真だけアップロードできます");
    this.name = "UnsupportedMediaTypeError";
  }
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`環境変数 ${name} が設定されていません`);
  }
  return value;
}

let client: S3Client | undefined;

function getClient(): S3Client {
  if (!client) {
    const endpoint = process.env.S3_ENDPOINT || undefined;
    const accessKeyId = process.env.S3_ACCESS_KEY_ID;
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
    client = new S3Client({
      region: requireEnv("S3_REGION"),
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}), // ローカル(S3互換)のときだけ
      ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
      requestChecksumCalculation: "WHEN_REQUIRED", // S3互換の保存先でも動くように
    });
  }
  return client;
}

const bucket = () => requireEnv("S3_BUCKET");

/** 写真のキー(保存場所)の形。uploads/{ユーザーID}/{ランダムなID}.{拡張子} */
const KEY_PATTERN = /^uploads\/([0-9a-f-]{36})\/[0-9a-f-]{36}\.(jpg|png|webp)$/i;

/** そのキーが、そのユーザーのアップロードした写真の形か(他人のファイルをひもづけられないようにする) */
export function isPhotoKeyOf(userId: string, key: string): boolean {
  const match = KEY_PATTERN.exec(key);
  return match !== null && match[1].toLowerCase() === userId.toLowerCase();
}

/**
 * ブラウザが、S3へ直接アップロードするための「署名つきPOST」を作る。
 * サイズの上限・ファイルの種類・保存先のキーが、署名に含まれる(変えると拒否される)。
 */
export async function createUploadTicket(
  userId: string,
  contentType: string,
): Promise<{ url: string; fields: Record<string, string>; key: string }> {
  const extension = EXTENSIONS[contentType];
  if (!extension) {
    throw new UnsupportedMediaTypeError();
  }
  const key = `uploads/${userId}/${randomUUID()}.${extension}`;
  const { url, fields } = await createPresignedPost(getClient(), {
    Bucket: bucket(),
    Key: key,
    Conditions: [["content-length-range", 1, MAX_PHOTO_BYTES]],
    Fields: { "Content-Type": contentType },
    Expires: UPLOAD_TICKET_SECONDS,
  });
  return { url, fields, key };
}

/**
 * 写真を表示するための、期限つきURL。
 * 署名の時刻を「時間の頭」にそろえるので、同じ時間帯は同じURLになり、ブラウザがキャッシュできる。
 */
export async function getViewUrl(key: string, now: Date = new Date()): Promise<string> {
  const signingDate = new Date(Math.floor(now.getTime() / HOUR_MS) * HOUR_MS);
  return getSignedUrl(getClient(), new GetObjectCommand({ Bucket: bucket(), Key: key }), {
    expiresIn: VIEW_URL_SECONDS,
    signingDate,
  });
}

/** アップロード済みのファイルを調べる。なければ null */
export async function statObject(key: string): Promise<{ size: number; contentType: string | undefined } | null> {
  try {
    const head = await getClient().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return { size: head.ContentLength ?? 0, contentType: head.ContentType };
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404) {
      return null;
    }
    throw error;
  }
}

/** ファイルを削除する。失敗しても、呼び出し元の処理は止めない(ログだけ残す) */
export async function deleteObjects(keys: string[]): Promise<void> {
  if (keys.length === 0) {
    return;
  }
  try {
    await getClient().send(
      new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }),
    );
  } catch (error) {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : "unknown error";
    console.error("Storage delete error:", detail.slice(0, 300));
  }
}
