import { beforeEach, describe, expect, it } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { GET as searchRoute } from "@/app/api/users/route";
import { resetDatabase } from "../helpers/db";
import { call, validUser } from "./helpers";

beforeEach(async () => {
  await resetDatabase();
  await call(register, { path: "/api/auth/register", body: validUser });
});

const search = (query: string) => call(searchRoute, { method: "GET", path: `/api/users?${query}` });

describe("GET /api/users?q=", () => {
  it("未ログインでも検索できる。公開情報だけ返す", async () => {
    const response = await search(`q=${encodeURIComponent("はなこ")}`);
    expect(response.status).toBe(200);
    const { users } = await response.json();
    expect(users).toEqual([{ id: expect.any(String), nickname: "はなこ", bio: null, avatarKey: null }]);
    expect(JSON.stringify(users)).not.toContain("hanako@example.com");
  });

  it("名前の途中のキーワードでも探せる", async () => {
    const { users } = await (await search(`q=${encodeURIComponent("なこ")}`)).json();
    expect(users).toHaveLength(1);
  });

  it("一致しなければ、空の一覧", async () => {
    expect((await (await search("q=zzz")).json()).users).toEqual([]);
  });

  it("キーワードがない・空白だけ・51字以上は400", async () => {
    for (const query of ["", "q=", "q=%20%20", `q=${"a".repeat(51)}`]) {
      const response = await search(query);
      expect(response.status, query).toBe(400);
      expect((await response.json()).error.fields.q).toBeTruthy();
    }
  });
});
