import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerUser } from "@/lib/auth/service";
import { createPost, deletePost, getPost, PostError, updatePost, type PostInput } from "@/lib/posts/service";
import * as storage from "@/lib/storage";
import { prisma, resetDatabase } from "../helpers/db";

// 保存先との通信(確認・削除)だけを、にせものに置き換える。署名の計算などは、本物を使う
vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  statObject: vi.fn(),
  deleteObjects: vi.fn(),
}));

const base: PostInput = {
  startDate: "2026-11-01",
  endDate: "2026-11-03",
  placeName: "嵐山の竹林",
  prefectureId: 26,
  body: "朝いちばんが静かでおすすめです。",
};

let hanako: string;
let taro: string;
let counter = 0;

/** そのユーザーが、アップロード済みの写真のキーを持っている状態をつくる */
function uploaded(userId: string, ext = "jpg") {
  counter += 1;
  const id = `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
  return `uploads/${userId}/${id}.${ext}`;
}

async function expectInvalidPhoto(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(PostError);
  expect((error as PostError).code).toBe("INVALID_PHOTO");
}

beforeEach(async () => {
  vi.mocked(storage.statObject).mockReset().mockResolvedValue({ size: 1000, contentType: "image/jpeg" });
  vi.mocked(storage.deleteObjects).mockReset().mockResolvedValue();
  await resetDatabase();
  hanako = (await registerUser({ email: "h@example.com", password: "tabi2026go", nickname: "はなこ" })).user.id;
  taro = (await registerUser({ email: "t@example.com", password: "tabi2026go", nickname: "たろう" })).user.id;
});

describe("投稿に写真をひもづける", () => {
  it("写真は、渡した順に並び、表示用の期限つきURLがつく", async () => {
    const keys = [uploaded(hanako), uploaded(hanako, "png"), uploaded(hanako, "webp")];
    vi.mocked(storage.statObject).mockImplementation(async (key) => ({
      size: 2000,
      contentType: key.endsWith("png") ? "image/png" : key.endsWith("webp") ? "image/webp" : "image/jpeg",
    }));

    const post = await createPost(hanako, { ...base, photoKeys: keys });
    expect(post.media.map((m) => [m.sortOrder, m.storageKey, m.kind])).toEqual(
      keys.map((key, index) => [index, key, "photo"]),
    );
    expect(post.media[0].url).toContain("X-Amz-Signature");
    expect((await getPost(post.id))?.media).toHaveLength(3);
  });

  it("写真なしでも投稿できる", async () => {
    expect((await createPost(hanako, base)).media).toEqual([]);
  });

  it("5枚以上や、同じ写真の重複は拒否する。投稿は作られない", async () => {
    const five = Array.from({ length: 5 }, () => uploaded(hanako));
    await expectInvalidPhoto(createPost(hanako, { ...base, photoKeys: five }));
    const dup = uploaded(hanako);
    await expectInvalidPhoto(createPost(hanako, { ...base, photoKeys: [dup, dup] }));
    expect(await prisma.post.count()).toBe(0);
  });

  it("他人のフォルダの写真や、形の違うキーは拒否する", async () => {
    await expectInvalidPhoto(createPost(hanako, { ...base, photoKeys: [uploaded(taro)] }));
    await expectInvalidPhoto(createPost(hanako, { ...base, photoKeys: ["uploads/../etc/passwd"] }));
    expect(storage.statObject).not.toHaveBeenCalled();
  });

  it("アップロードされていない写真は拒否する", async () => {
    vi.mocked(storage.statObject).mockResolvedValue(null);
    await expectInvalidPhoto(createPost(hanako, { ...base, photoKeys: [uploaded(hanako)] }));
  });

  it("サイズが大きすぎる・種類が違う写真は拒否する(保存先での実際の値で確認)", async () => {
    vi.mocked(storage.statObject).mockResolvedValue({ size: storage.MAX_PHOTO_BYTES + 1, contentType: "image/jpeg" });
    await expectInvalidPhoto(createPost(hanako, { ...base, photoKeys: [uploaded(hanako)] }));
    vi.mocked(storage.statObject).mockResolvedValue({ size: 1000, contentType: "text/html" });
    await expectInvalidPhoto(createPost(hanako, { ...base, photoKeys: [uploaded(hanako)] }));
  });

  it("すでに別の投稿で使われている写真は拒否する", async () => {
    const key = uploaded(hanako);
    await createPost(hanako, { ...base, photoKeys: [key] });
    await expectInvalidPhoto(createPost(hanako, { ...base, photoKeys: [key] }));
  });
});

describe("写真つきの投稿の編集・削除", () => {
  it("写真を入れ替えられる。外した写真は、保存先からも消す", async () => {
    const [a, b, c] = [uploaded(hanako), uploaded(hanako), uploaded(hanako)];
    const post = await createPost(hanako, { ...base, photoKeys: [a, b] });
    vi.mocked(storage.statObject).mockClear(); // 作成時の確認の記録を消す

    const updated = await updatePost(post.id, hanako, { ...base, photoKeys: [c, a] });
    expect(updated.media.map((m) => m.storageKey)).toEqual([c, a]);
    expect(storage.deleteObjects).toHaveBeenCalledWith([b]);
    // もとから付いていた写真(a)は、確認し直さない。新しい写真(c)だけ確認する
    expect(storage.statObject).toHaveBeenCalledWith(c);
    expect(storage.statObject).not.toHaveBeenCalledWith(a);
  });

  it("photoKeys を送らなければ、写真は変わらない。空の配列なら、すべて外す", async () => {
    const a = uploaded(hanako);
    const post = await createPost(hanako, { ...base, photoKeys: [a] });

    const kept = await updatePost(post.id, hanako, { ...base, placeName: "渡月橋" });
    expect(kept.media.map((m) => m.storageKey)).toEqual([a]);
    expect(storage.deleteObjects).not.toHaveBeenCalled();

    const cleared = await updatePost(post.id, hanako, { ...base, photoKeys: [] });
    expect(cleared.media).toEqual([]);
    expect(storage.deleteObjects).toHaveBeenCalledWith([a]);
  });

  it("写真が不正なら、編集は失敗し、元の内容のまま", async () => {
    const a = uploaded(hanako);
    const post = await createPost(hanako, { ...base, photoKeys: [a] });
    await expectInvalidPhoto(updatePost(post.id, hanako, { ...base, placeName: "のっとり", photoKeys: [uploaded(taro)] }));
    const current = await getPost(post.id);
    expect(current?.placeName).toBe("嵐山の竹林");
    expect(current?.media.map((m) => m.storageKey)).toEqual([a]);
  });

  it("投稿を削除すると、写真も保存先から消す。削除に失敗しても、投稿は消える", async () => {
    const a = uploaded(hanako);
    const post = await createPost(hanako, { ...base, photoKeys: [a] });
    await deletePost(post.id, hanako);
    expect(storage.deleteObjects).toHaveBeenCalledWith([a]);
    expect(await getPost(post.id)).toBeNull();
  });
});
