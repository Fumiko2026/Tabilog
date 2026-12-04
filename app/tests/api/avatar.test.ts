import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { GET as avatarRoute } from "@/app/api/avatars/[id]/route";
import { PATCH as updateMeRoute } from "@/app/api/users/me/route";
import * as storage from "@/lib/storage";
import { resetDatabase } from "../helpers/db";
import { call, parseSetCookies, validUser } from "./helpers";

vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  statObject: vi.fn(),
  deleteObjects: vi.fn(),
}));

let cookies: { access_token: string };
let userId: string;
let key: string;

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(storage.statObject).mockReset().mockResolvedValue({ size: 1000, contentType: "image/png" });
  vi.mocked(storage.deleteObjects).mockReset().mockResolvedValue();
  const response = await call(register, { path: "/api/auth/register", body: validUser });
  cookies = { access_token: parseSetCookies(response).access_token.value };
  userId = (await response.json()).user.id;
  key = `uploads/${userId}/00000000-0000-4000-8000-000000000001.png`;
});

const updateMe = (body: unknown, origin?: string) =>
  call(updateMeRoute, { method: "PATCH", path: "/api/users/me", body, cookies, origin });
const avatar = (id: string) => call(avatarRoute, { method: "GET", path: `/api/avatars/${id}`, params: { id } });

describe("PATCH /api/users/me の avatarKey", () => {
  it("アイコンを設定できる。null で、初期のアイコンに戻せる", async () => {
    const set = await updateMe({ avatarKey: key });
    expect(set.status).toBe(200);
    expect((await set.json()).user.avatarKey).toBe(key);
    expect((await (await updateMe({ avatarKey: null })).json()).user.avatarKey).toBeNull();
  });

  it("正しくない指定は400(他人の画像・未アップロード)", async () => {
    const others = await updateMe({ avatarKey: `uploads/${"0".repeat(8)}-0000-4000-8000-000000000000/${"0".repeat(8)}-0000-4000-8000-000000000001.png` });
    expect(others.status).toBe(400);
    expect((await others.json()).error.fields.avatarKey).toBeTruthy();

    vi.mocked(storage.statObject).mockResolvedValueOnce(null);
    expect((await updateMe({ avatarKey: key })).status).toBe(400);
    expect((await updateMe({ avatarKey: 123 })).status).toBe(400);
  });

  it("Originが違えば403。設定されない", async () => {
    expect((await updateMe({ avatarKey: key }, "https://evil.example.com")).status).toBe(403);
    expect(storage.statObject).not.toHaveBeenCalled();
  });
});

describe("GET /api/avatars/[id]", () => {
  it("アイコンがあれば、期限つきの表示用URLへ転送する(未ログインでも見られる)", async () => {
    await updateMe({ avatarKey: key });
    const response = await avatar(userId);
    expect(response.status).toBe(302);
    const location = response.headers.get("location") ?? "";
    expect(location).toContain(key);
    expect(location).toContain("X-Amz-Signature");
    expect(response.headers.get("cache-control")).toMatch(/max-age=\d+/);
  });

  it("アイコンがない・存在しないユーザー・形が違うIDは404", async () => {
    expect((await avatar(userId)).status).toBe(404);
    expect((await avatar("3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11")).status).toBe(404);
    expect((await avatar("not-a-uuid")).status).toBe(404);
  });
});
