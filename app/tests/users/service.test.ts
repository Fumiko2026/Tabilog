import { beforeEach, describe, expect, it } from "vitest";
import { registerUser } from "@/lib/auth/service";
import { searchUsers } from "@/lib/users/service";
import { prisma, resetDatabase } from "../helpers/db";

async function signUp(nickname: string) {
  return (await registerUser({ email: `${nickname}@example.com`, password: "tabi2026go", nickname })).user.id;
}

beforeEach(async () => {
  await resetDatabase();
});

describe("ユーザー検索(ニックネーム)", () => {
  it("部分一致で探す。大文字・小文字は区別しない", async () => {
    const a = await signUp("tabi_hanako");
    const b = await signUp("Hanako-san");
    await signUp("taro");

    const found = (await searchUsers("hanako")).map((u) => u.id).sort();
    expect(found).toEqual([a, b].sort());
  });

  it("日本語のニックネームも探せる", async () => {
    const id = await signUp("京都ぐらし");
    await signUp("沖縄ぐらし");
    expect((await searchUsers("京都")).map((u) => u.id)).toEqual([id]);
  });

  it("前方一致を、先に並べる", async () => {
    await signUp("my_tabi");
    await signUp("tabi_lover");
    await signUp("a_tabi_b");
    const names = (await searchUsers("tabi")).map((u) => u.nickname);
    expect(names[0]).toBe("tabi_lover");
    expect(names.slice(1).sort()).toEqual(["a_tabi_b", "my_tabi"]);
  });

  it("%や_は、ふつうの文字として探す(全員が一致しない)", async () => {
    await signUp("hanako");
    const hit = await signUp("a_b_c");
    expect((await searchUsers("%")).length).toBe(0);
    expect((await searchUsers("_")).map((u) => u.id)).toEqual([hit]);
  });

  it("公開してよい情報だけ返す(メール・パスワードは含めない)", async () => {
    const id = await signUp("hanako");
    await prisma.user.update({ where: { id }, data: { bio: "旅が好きです" } });
    const [user] = await searchUsers("hanako");
    expect(user).toEqual({ id, nickname: "hanako", bio: "旅が好きです", avatarKey: null });
  });

  it("最大30件まで返す", async () => {
    for (let i = 0; i < 32; i++) await signUp(`user${String(i).padStart(2, "0")}`);
    expect((await searchUsers("user")).length).toBe(30);
  });
});
