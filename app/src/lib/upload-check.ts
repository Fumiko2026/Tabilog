import { MAX_PHOTO_BYTES, statObject } from "@/lib/storage";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type UploadCheck = "OK" | "MISSING" | "INVALID";

/** アップロード済みの画像を、保存先で確認する(あるか・大きさ・種類)。署名つきPOSTの条件を、サーバー側でも確かめる */
export async function checkUploadedImage(key: string): Promise<UploadCheck> {
  const stat = await statObject(key);
  if (!stat) return "MISSING";
  if (stat.size < 1 || stat.size > MAX_PHOTO_BYTES || !ALLOWED_TYPES.has(stat.contentType ?? "")) return "INVALID";
  return "OK";
}
