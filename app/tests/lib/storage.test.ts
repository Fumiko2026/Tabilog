import { describe, expect, it } from "vitest";
import {
  MAX_PHOTO_BYTES,
  createUploadTicket,
  getViewUrl,
  isPhotoKeyOf,
  UnsupportedMediaTypeError,
} from "@/lib/storage";

const USER = "3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11";
const OTHER = "9d0e1c3a-1111-4222-8333-444455556666";

describe("写真のアップロード用チケット(署名つきPOST)", () => {
  it("自分用のフォルダの下に、推測されにくい名前のキーを作る", async () => {
    const a = await createUploadTicket(USER, "image/jpeg");
    const b = await createUploadTicket(USER, "image/jpeg");
    expect(a.key).toMatch(new RegExp(`^uploads/${USER}/[0-9a-f-]{36}\\.jpg$`));
    expect(a.key).not.toBe(b.key);
    expect(a.url).toContain("test-bucket");
  });

  it("jpeg・png・webp だけ許可し、拡張子は種類から決める", async () => {
    expect((await createUploadTicket(USER, "image/png")).key).toMatch(/\.png$/);
    expect((await createUploadTicket(USER, "image/webp")).key).toMatch(/\.webp$/);
    for (const type of ["image/svg+xml", "image/gif", "text/html", "application/pdf", ""]) {
      await expect(createUploadTicket(USER, type)).rejects.toBeInstanceOf(UnsupportedMediaTypeError);
    }
  });

  it("署名に、サイズの上限(5MB)と、ファイルの種類の固定が含まれる", async () => {
    const { fields, key } = await createUploadTicket(USER, "image/png");
    const policy = JSON.parse(Buffer.from(fields.Policy, "base64").toString("utf8"));
    expect(policy.conditions).toContainEqual(["content-length-range", 1, MAX_PHOTO_BYTES]);
    expect(policy.conditions).toContainEqual({ key });
    expect(policy.conditions).toContainEqual({ "Content-Type": "image/png" });
    // 期限が短い(10分以内)
    expect(new Date(policy.expiration).getTime() - Date.now()).toBeLessThanOrEqual(10 * 60 * 1000);
  });
});

describe("キーの確認(他人のファイルを、自分の投稿にひもづけられないように)", () => {
  it("自分のフォルダの、正しい形のキーだけ通る", () => {
    const own = `uploads/${USER}/3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d12.webp`;
    expect(isPhotoKeyOf(USER, own)).toBe(true);
    expect(isPhotoKeyOf(OTHER, own)).toBe(false);
  });

  it("フォルダをさかのぼるキーや、変な拡張子は通らない", () => {
    const id = "3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d12";
    expect(isPhotoKeyOf(USER, `uploads/${USER}/../${OTHER}/${id}.jpg`)).toBe(false);
    expect(isPhotoKeyOf(USER, `uploads/${USER}/${id}.svg`)).toBe(false);
    expect(isPhotoKeyOf(USER, `uploads/${USER}/${id}.jpg/extra`)).toBe(false);
    expect(isPhotoKeyOf(USER, `uploads/${USER}/x.jpg`)).toBe(false);
    expect(isPhotoKeyOf(USER, "")).toBe(false);
  });
});

describe("表示用の期限つきURL", () => {
  const key = `uploads/${USER}/3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d12.jpg`;

  it("署名つきで、期限がある", async () => {
    const url = new URL(await getViewUrl(key));
    expect(url.pathname).toContain(key);
    expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy();
    expect(Number(url.searchParams.get("X-Amz-Expires"))).toBeGreaterThanOrEqual(3600);
  });

  it("同じ時間帯なら同じURLになる(ブラウザが写真をキャッシュできる)", async () => {
    const at = new Date("2026-12-05T10:05:00Z");
    const later = new Date("2026-12-05T10:55:00Z");
    expect(await getViewUrl(key, at)).toBe(await getViewUrl(key, later));
    expect(await getViewUrl(key, at)).not.toBe(await getViewUrl(key, new Date("2026-12-05T11:05:00Z")));
  });
});
