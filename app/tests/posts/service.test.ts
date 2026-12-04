import { beforeEach, describe, expect, it } from "vitest";
import { registerUser } from "@/lib/auth/service";
import {
  PostError,
  createPost,
  deletePost,
  getPost,
  listPosts,
  updatePost,
  type PostInput,
} from "@/lib/posts/service";
import { prisma, resetDatabase } from "../helpers/db";

const kyoto: PostInput = {
  startDate: "2026-11-01",
  endDate: "2026-11-03",
  placeName: "嵐山の竹林",
  prefectureId: 26, // 京都府(関西)
  body: "朝いちばんが静かでおすすめです。",
};

let hanako: string;
let taro: string;

async function expectPostError(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(PostError);
  expect((error as PostError).code).toBe(code);
}

/** 投稿の作成日時を、順番がわかるようにずらして作る */
async function createAt(userId: string, input: PostInput, minutesAgo: number) {
  const post = await createPost(userId, input);
  await prisma.post.update({
    where: { id: post.id },
    data: { createdAt: new Date(Date.now() - minutesAgo * 60_000) },
  });
  return post;
}

beforeEach(async () => {
  await resetDatabase();
  hanako = (await registerUser({ email: "h@example.com", password: "tabi2026go", nickname: "はなこ" })).user.id;
  taro = (await registerUser({ email: "t@example.com", password: "tabi2026go", nickname: "たろう" })).user.id;
});

describe("投稿を作る・見る", () => {
  it("作った投稿を、投稿者・都道府県・地方つきで返す", async () => {
    const post = await createPost(hanako, kyoto);
    expect(post).toMatchObject({
      id: expect.any(String),
      startDate: "2026-11-01",
      endDate: "2026-11-03",
      placeName: "嵐山の竹林",
      body: kyoto.body,
      prefecture: { id: 26, name: "京都府", regionId: 5, regionName: "関西" },
      author: { id: hanako, nickname: "はなこ", avatarKey: null },
      media: [],
      likeCount: 0,
      commentCount: 0,
      likedByMe: false,
    });
    expect(Object.keys(post.author)).not.toContain("email");
  });

  it("存在しない都道府県は、拒否する", async () => {
    await expectPostError(createPost(hanako, { ...kyoto, prefectureId: 99 }), "INVALID_PREFECTURE");
  });

  it("日付は、タイムゾーンでずれずに、そのまま返る", async () => {
    const post = await createPost(hanako, { ...kyoto, startDate: "2026-01-01", endDate: "2026-01-01" });
    expect((await getPost(post.id))?.startDate).toBe("2026-01-01");
  });

  it("存在しない投稿は null(IDの形式が違っても null)", async () => {
    expect(await getPost("3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11")).toBeNull();
    expect(await getPost("not-a-uuid")).toBeNull();
  });

  it("いいね数・コメント数・自分がいいね済みかを数える", async () => {
    const post = await createPost(hanako, kyoto);
    await prisma.like.createMany({
      data: [
        { userId: hanako, postId: post.id },
        { userId: taro, postId: post.id },
      ],
    });
    await prisma.comment.create({ data: { postId: post.id, userId: taro, body: "行きたい!" } });

    expect(await getPost(post.id)).toMatchObject({ likeCount: 2, commentCount: 1, likedByMe: false });
    expect(await getPost(post.id, taro)).toMatchObject({ likedByMe: true });
  });
});

describe("投稿一覧", () => {
  it("新しい順に返す", async () => {
    const old = await createAt(hanako, kyoto, 30);
    const mid = await createAt(taro, kyoto, 20);
    const latest = await createAt(hanako, kyoto, 10);

    const { posts } = await listPosts({ feed: "all", limit: 20 });
    expect(posts.map((p) => p.id)).toEqual([latest.id, mid.id, old.id]);
  });

  it("続きは、cursor で読み込む(重複も抜けもない)", async () => {
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) ids.push((await createAt(hanako, kyoto, 50 - i * 10)).id);
    ids.reverse(); // 新しい順

    const first = await listPosts({ feed: "all", limit: 2 });
    expect(first.posts.map((p) => p.id)).toEqual(ids.slice(0, 2));
    expect(first.nextCursor).toEqual(expect.any(String));

    const second = await listPosts({ feed: "all", limit: 2, cursor: first.nextCursor! });
    expect(second.posts.map((p) => p.id)).toEqual(ids.slice(2, 4));

    const third = await listPosts({ feed: "all", limit: 2, cursor: second.nextCursor! });
    expect(third.posts.map((p) => p.id)).toEqual(ids.slice(4));
    expect(third.nextCursor).toBeNull();
  });

  it("同じ作成日時でも、順番が決まっていて、抜けない", async () => {
    const same = new Date("2026-11-01T00:00:00Z");
    for (let i = 0; i < 4; i++) {
      const p = await createPost(hanako, kyoto);
      await prisma.post.update({ where: { id: p.id }, data: { createdAt: same } });
    }
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await listPosts({ feed: "all", limit: 3, cursor });
      seen.push(...page.posts.map((p) => p.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(new Set(seen).size).toBe(4);
  });

  it("不正な cursor は、INVALID_CURSOR", async () => {
    await expectPostError(listPosts({ feed: "all", limit: 20, cursor: "xxxx" }), "INVALID_CURSOR");
  });

  it("都道府県・地方・投稿者で絞り込める", async () => {
    const kyotoPost = await createPost(hanako, kyoto);
    const tokyoPost = await createPost(taro, { ...kyoto, prefectureId: 13 }); // 東京都(関東)
    const okinawa = await createPost(taro, { ...kyoto, prefectureId: 47 }); // 沖縄県(九州・沖縄)

    const ids = async (query: Parameters<typeof listPosts>[0]) =>
      (await listPosts(query)).posts.map((p) => p.id).sort();

    expect(await ids({ feed: "all", limit: 20, prefecture: 26 })).toEqual([kyotoPost.id]);
    expect(await ids({ feed: "all", limit: 20, region: 3 })).toEqual([tokyoPost.id]);
    expect(await ids({ feed: "all", limit: 20, region: 8 })).toEqual([okinawa.id]);
    expect(await ids({ feed: "all", limit: 20, userId: taro })).toEqual([tokyoPost.id, okinawa.id].sort());
  });

  it("キーワードは、行った所とおすすめポイントを部分一致で探す", async () => {
    const a = await createPost(hanako, { ...kyoto, placeName: "清水寺", body: "夜のライトアップが最高" });
    const b = await createPost(hanako, { ...kyoto, placeName: "伏見稲荷", body: "清水寺とあわせて回れる" });
    await createPost(hanako, { ...kyoto, placeName: "金閣寺", body: "冬の雪景色" });

    const found = (await listPosts({ feed: "all", limit: 20, q: "清水" })).posts.map((p) => p.id).sort();
    expect(found).toEqual([a.id, b.id].sort());
  });

  it("キーワードの % や _ は、ふつうの文字として探す(全件一致にならない)", async () => {
    await createPost(hanako, { ...kyoto, body: "とても良い" });
    const hit = await createPost(hanako, { ...kyoto, body: "100%おすすめ" });
    expect((await listPosts({ feed: "all", limit: 20, q: "%" })).posts.map((p) => p.id)).toEqual([hit.id]);
    expect((await listPosts({ feed: "all", limit: 20, q: "_" })).posts).toEqual([]);
  });

  it("フォロー中は、フォローしている人の投稿だけ(自分の投稿は含めない)", async () => {
    const mine = await createPost(hanako, kyoto);
    const followed = await createPost(taro, kyoto);
    const other = (await registerUser({ email: "o@example.com", password: "tabi2026go", nickname: "ほか" })).user.id;
    await createPost(other, kyoto);
    await prisma.follow.create({ data: { followerId: hanako, followeeId: taro } });

    const { posts } = await listPosts({ feed: "following", limit: 20 }, hanako);
    expect(posts.map((p) => p.id)).toEqual([followed.id]);
    expect(posts.map((p) => p.id)).not.toContain(mine.id);
  });

  it("フォロー中なのにログインしていなければ、UNAUTHENTICATED", async () => {
    await expectPostError(listPosts({ feed: "following", limit: 20 }), "UNAUTHENTICATED");
  });
});

describe("投稿の編集・削除", () => {
  it("本人は編集できて、更新後の内容が返る", async () => {
    const post = await createPost(hanako, kyoto);
    const updated = await updatePost(post.id, hanako, { ...kyoto, placeName: "渡月橋", prefectureId: 13 });
    expect(updated).toMatchObject({ id: post.id, placeName: "渡月橋", prefecture: { id: 13, regionName: "関東" } });
    expect((await getPost(post.id))?.placeName).toBe("渡月橋");
  });

  it("他人の投稿の編集は FORBIDDEN。内容は変わらない", async () => {
    const post = await createPost(hanako, kyoto);
    await expectPostError(updatePost(post.id, taro, { ...kyoto, placeName: "のっとり" }), "FORBIDDEN");
    expect((await getPost(post.id))?.placeName).toBe("嵐山の竹林");
  });

  it("存在しない投稿の編集・削除は NOT_FOUND", async () => {
    const missing = "3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11";
    await expectPostError(updatePost(missing, hanako, kyoto), "NOT_FOUND");
    await expectPostError(deletePost(missing, hanako), "NOT_FOUND");
    await expectPostError(deletePost("not-a-uuid", hanako), "NOT_FOUND");
  });

  it("本人は削除できる。いいね・コメントも、いっしょに消える", async () => {
    const post = await createPost(hanako, kyoto);
    await prisma.like.create({ data: { userId: taro, postId: post.id } });
    await prisma.comment.create({ data: { postId: post.id, userId: taro, body: "いいね" } });

    await deletePost(post.id, hanako);
    expect(await getPost(post.id)).toBeNull();
    expect(await prisma.like.count()).toBe(0);
    expect(await prisma.comment.count()).toBe(0);
  });

  it("他人の投稿の削除は FORBIDDEN。投稿は残る", async () => {
    const post = await createPost(hanako, kyoto);
    await expectPostError(deletePost(post.id, taro), "FORBIDDEN");
    expect(await getPost(post.id)).not.toBeNull();
  });
});
