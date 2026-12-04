import { beforeEach, describe, expect, it } from "vitest";
import { prisma, resetDatabase } from "../helpers/db";

// DB設計書(docs/db-design.md)で決めたルールが、DBで守られているかを確認する

const KYOTO_ID = 26;

async function createUser(nickname: string) {
  return prisma.user.create({
    data: { email: `${nickname}@example.com`, passwordHash: "hash", nickname },
  });
}

async function createPost(userId: string, overrides: { startDate?: Date; endDate?: Date } = {}) {
  return prisma.post.create({
    data: {
      userId,
      startDate: overrides.startDate ?? new Date("2026-11-20"),
      endDate: overrides.endDate ?? new Date("2026-11-22"),
      placeName: "清水寺",
      prefectureId: KYOTO_ID,
      body: "朝早く行くと空いています",
    },
  });
}

beforeEach(async () => {
  await resetDatabase();
});

describe("固定データ", () => {
  it("地方は8区分、都道府県は47ある", async () => {
    expect(await prisma.region.count()).toBe(8);
    expect(await prisma.prefecture.count()).toBe(47);
  });

  it("京都府は関西に属する", async () => {
    const kyoto = await prisma.prefecture.findUniqueOrThrow({
      where: { id: KYOTO_ID },
      include: { region: true },
    });
    expect(kyoto.name).toBe("京都府");
    expect(kyoto.region.name).toBe("関西");
  });

  it("データを空にしても、固定データは消えない", async () => {
    await resetDatabase();
    expect(await prisma.prefecture.count()).toBe(47);
  });
});

describe("ユーザー", () => {
  it("同じメールアドレスでは登録できない", async () => {
    await createUser("hanako");
    await expect(
      prisma.user.create({
        data: { email: "hanako@example.com", passwordHash: "hash", nickname: "別の名前" },
      }),
    ).rejects.toThrow();
  });

  it("同じニックネームでは登録できない", async () => {
    await createUser("hanako");
    await expect(
      prisma.user.create({
        data: { email: "other@example.com", passwordHash: "hash", nickname: "hanako" },
      }),
    ).rejects.toThrow();
  });

  it("ニックネームは20字まで", async () => {
    await expect(
      prisma.user.create({
        data: { email: "long@example.com", passwordHash: "hash", nickname: "あ".repeat(21) },
      }),
    ).rejects.toThrow();
  });
});

describe("投稿", () => {
  it("旅行の終了日が開始日より前の投稿は作れない", async () => {
    const user = await createUser("hanako");
    await expect(
      createPost(user.id, { startDate: new Date("2026-11-22"), endDate: new Date("2026-11-20") }),
    ).rejects.toThrow();
  });

  it("日帰り(開始日と終了日が同じ)の投稿は作れる", async () => {
    const user = await createUser("hanako");
    const day = new Date("2026-11-20");
    await expect(createPost(user.id, { startDate: day, endDate: day })).resolves.toBeTruthy();
  });

  it("おすすめポイントは100字まで", async () => {
    const user = await createUser("hanako");
    const base = {
      userId: user.id,
      startDate: new Date("2026-11-20"),
      endDate: new Date("2026-11-20"),
      placeName: "清水寺",
      prefectureId: KYOTO_ID,
    };
    await expect(prisma.post.create({ data: { ...base, body: "あ".repeat(100) } })).resolves.toBeTruthy();
    await expect(prisma.post.create({ data: { ...base, body: "あ".repeat(101) } })).rejects.toThrow();
  });

  it("投稿を消すと、写真・いいね・コメントも一緒に消える", async () => {
    const author = await createUser("hanako");
    const fan = await createUser("taro");
    const post = await createPost(author.id);
    await prisma.postMedia.create({
      data: { postId: post.id, kind: "photo", storageKey: "photos/a.jpg", sortOrder: 0 },
    });
    await prisma.like.create({ data: { userId: fan.id, postId: post.id } });
    await prisma.comment.create({ data: { postId: post.id, userId: fan.id, body: "素敵!" } });

    await prisma.post.delete({ where: { id: post.id } });

    expect(await prisma.postMedia.count()).toBe(0);
    expect(await prisma.like.count()).toBe(0);
    expect(await prisma.comment.count()).toBe(0);
  });

  it("同じ投稿の、同じ表示順の写真は登録できない", async () => {
    const user = await createUser("hanako");
    const post = await createPost(user.id);
    const media = { postId: post.id, kind: "photo" as const, storageKey: "a.jpg", sortOrder: 0 };
    await prisma.postMedia.create({ data: media });
    await expect(prisma.postMedia.create({ data: { ...media, storageKey: "b.jpg" } })).rejects.toThrow();
  });
});

describe("いいね・コメント・フォロー", () => {
  it("同じ人が同じ投稿に、2回いいねはできない", async () => {
    const user = await createUser("hanako");
    const post = await createPost(user.id);
    await prisma.like.create({ data: { userId: user.id, postId: post.id } });
    await expect(prisma.like.create({ data: { userId: user.id, postId: post.id } })).rejects.toThrow();
  });

  it("コメントは100字まで", async () => {
    const user = await createUser("hanako");
    const post = await createPost(user.id);
    const data = { postId: post.id, userId: user.id };
    await expect(prisma.comment.create({ data: { ...data, body: "あ".repeat(100) } })).resolves.toBeTruthy();
    await expect(prisma.comment.create({ data: { ...data, body: "あ".repeat(101) } })).rejects.toThrow();
  });

  it("自分自身はフォローできない", async () => {
    const user = await createUser("hanako");
    await expect(
      prisma.follow.create({ data: { followerId: user.id, followeeId: user.id } }),
    ).rejects.toThrow();
  });

  it("同じ人を2回フォローはできない", async () => {
    const a = await createUser("hanako");
    const b = await createUser("taro");
    await prisma.follow.create({ data: { followerId: a.id, followeeId: b.id } });
    await expect(
      prisma.follow.create({ data: { followerId: a.id, followeeId: b.id } }),
    ).rejects.toThrow();
  });
});
