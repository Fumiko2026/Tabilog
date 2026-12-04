import { beforeEach, describe, expect, it } from "vitest";
import { registerUser } from "@/lib/auth/service";
import { createPost } from "@/lib/posts/service";
import { follow, getProfile, unfollow, updateProfile, UserError } from "@/lib/users/service";
import { prisma, resetDatabase } from "../helpers/db";

async function signUp(nickname: string) {
  return (await registerUser({ email: `${nickname}@example.com`, password: "tabi2026go", nickname })).user.id;
}

async function expectUserError(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(UserError);
  expect((error as UserError).code).toBe(code);
}

let hanako: string;
let taro: string;

beforeEach(async () => {
  await resetDatabase();
  hanako = await signUp("hanako");
  taro = await signUp("taro");
});

describe("プロフィールの表示", () => {
  it("ニックネーム・自己紹介・投稿数・フォロー数・フォロワー数を返す(秘密の情報は含めない)", async () => {
    await prisma.user.update({ where: { id: hanako }, data: { bio: "旅が好きです" } });
    await createPost(hanako, { startDate: "2026-11-01", endDate: "2026-11-01", placeName: "嵐山", prefectureId: 26, body: "よい" });
    await follow(hanako, taro);
    await follow(taro, hanako);
    const third = await signUp("jiro");
    await follow(third, hanako);

    const profile = await getProfile(hanako);
    expect(profile).toEqual({
      id: hanako,
      nickname: "hanako",
      bio: "旅が好きです",
      avatarKey: null,
      postCount: 1,
      followingCount: 1,
      followerCount: 2,
      followedByMe: false,
    });
  });

  it("見ている人が、フォロー中かどうかがわかる", async () => {
    await follow(taro, hanako);
    expect((await getProfile(hanako, taro))?.followedByMe).toBe(true);
    expect((await getProfile(hanako))?.followedByMe).toBe(false);
    expect((await getProfile(taro, hanako))?.followedByMe).toBe(false);
  });

  it("存在しない・形式の違うIDは null", async () => {
    expect(await getProfile("3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11")).toBeNull();
    expect(await getProfile("not-a-uuid")).toBeNull();
  });
});

describe("プロフィールの変更", () => {
  it("ニックネームと自己紹介を変えられる", async () => {
    const user = await updateProfile(hanako, { nickname: "はなこ", bio: "京都が好き" });
    expect(user).toEqual({ id: hanako, nickname: "はなこ", bio: "京都が好き", avatarKey: null });
  });

  it("指定した項目だけが変わる。自己紹介を空にすると、未設定(null)になる", async () => {
    await updateProfile(hanako, { bio: "旅が好き" });
    expect((await updateProfile(hanako, { nickname: "hana2" })).bio).toBe("旅が好き");
    expect((await updateProfile(hanako, { bio: null })).bio).toBeNull();
  });

  it("他の人が使っているニックネームは NICKNAME_TAKEN。自分のままなら問題ない", async () => {
    await expectUserError(updateProfile(hanako, { nickname: "taro" }), "NICKNAME_TAKEN");
    expect((await updateProfile(hanako, { nickname: "hanako" })).nickname).toBe("hanako");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: hanako } })).nickname).toBe("hanako");
  });
});

describe("フォロー", () => {
  it("フォローできる。くり返しても、1件のまま", async () => {
    await follow(hanako, taro);
    await follow(hanako, taro);
    expect(await prisma.follow.count()).toBe(1);
  });

  it("フォローをやめられる。くり返しても、エラーにならない", async () => {
    await follow(hanako, taro);
    await unfollow(hanako, taro);
    await unfollow(hanako, taro);
    expect(await prisma.follow.count()).toBe(0);
  });

  it("自分自身は、フォローできない", async () => {
    await expectUserError(follow(hanako, hanako), "CANNOT_FOLLOW_SELF");
    expect(await prisma.follow.count()).toBe(0);
  });

  it("存在しないユーザーは、フォローできない", async () => {
    await expectUserError(follow(hanako, "3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11"), "NOT_FOUND");
    await expectUserError(follow(hanako, "not-a-uuid"), "NOT_FOUND");
  });
});
