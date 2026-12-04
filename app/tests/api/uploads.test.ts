import { beforeEach, describe, expect, it } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as presign } from "@/app/api/uploads/presign/route";
import { POST as createPostRoute } from "@/app/api/posts/route";
import { resetDatabase } from "../helpers/db";
import { call, parseSetCookies } from "./helpers";

let cookies: { access_token: string };
let userId: string;

beforeEach(async () => {
  await resetDatabase();
  const response = await call(register, {
    path: "/api/auth/register",
    body: { email: "hanako@example.com", password: "tabi2026go", nickname: "はなこ" },
  });
  cookies = { access_token: parseSetCookies(response).access_token.value };
  userId = (await response.json()).user.id;
});

const request = (body: unknown, options: Partial<Parameters<typeof call>[1]> = {}) =>
  call(presign, { path: "/api/uploads/presign", body, cookies, ...options });

describe("POST /api/uploads/presign", () => {
  it("ログイン中なら、アップロード用の署名つきPOSTと、保存先のキーを返す", async () => {
    const response = await request({ contentType: "image/jpeg" });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.key).toMatch(new RegExp(`^uploads/${userId}/`));
    expect(body.url).toContain("test-bucket");
    expect(body.fields.key).toBe(body.key);
    expect(body.fields.Policy).toBeTruthy();
    expect(body.fields.Policy).not.toContain("test-secret-key"); // 秘密の鍵そのものは含まれない
    expect(JSON.stringify(body)).not.toContain("test-secret-key-0123456789");
  });

  it("未ログインは401、Originが違えば403", async () => {
    expect((await request({ contentType: "image/png" }, { cookies: undefined })).status).toBe(401);
    expect((await request({ contentType: "image/png" }, { origin: "https://evil.example.com" })).status).toBe(403);
  });

  it("jpeg・png・webp 以外や、指定なしは400", async () => {
    for (const body of [{ contentType: "image/svg+xml" }, { contentType: "image/gif" }, { contentType: 1 }, {}]) {
      const response = await request(body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect((await response.json()).error.fields.contentType).toBeTruthy();
    }
  });
});

describe("投稿作成での写真の確認", () => {
  it("他人のフォルダの写真は、400(photoKeys のエラー)", async () => {
    const response = await call(createPostRoute, {
      path: "/api/posts",
      cookies,
      body: {
        startDate: "2026-11-01",
        endDate: "2026-11-01",
        placeName: "嵐山",
        prefectureId: 26,
        body: "よかった",
        photoKeys: ["uploads/9d0e1c3a-1111-4222-8333-444455556666/00000000-0000-4000-8000-000000000001.jpg"],
      },
    });
    expect(response.status).toBe(400);
    expect((await response.json()).error.fields.photoKeys).toBeTruthy();
  });

  it("5枚以上は400", async () => {
    const response = await call(createPostRoute, {
      path: "/api/posts",
      cookies,
      body: {
        startDate: "2026-11-01",
        endDate: "2026-11-01",
        placeName: "嵐山",
        prefectureId: 26,
        body: "よかった",
        photoKeys: ["a", "b", "c", "d", "e"],
      },
    });
    expect(response.status).toBe(400);
  });
});
