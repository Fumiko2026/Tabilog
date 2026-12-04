import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerUser } from "@/lib/auth/service";
import { createPost } from "@/lib/posts/service";
import * as storage from "@/lib/storage";
import { UserError, getProfile, updateProfile } from "@/lib/users/service";
import { prisma, resetDatabase } from "../helpers/db";

vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  statObject: vi.fn(),
  deleteObjects: vi.fn(),
}));

let counter = 0;
const keyOf = (userId: string, ext = "jpg") =>
  `uploads/${userId}/00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}.${ext}`;

async function signUp(nickname: string) {
  return (await registerUser({ email: `${nickname}@example.com`, password: "tabi2026go", nickname })).user.id;
}

async function expectInvalidAvatar(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(UserError);
  expect((error as UserError).code).toBe("INVALID_AVATAR");
}

let hanako: string;
let taro: string;

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(storage.statObject).mockReset().mockResolvedValue({ size: 1000, contentType: "image/jpeg" });
  vi.mocked(storage.deleteObjects).mockReset().mockResolvedValue();
  hanako = await signUp("hanako");
  taro = await signUp("taro");
});

describe("アイコン画像の設定", () => {
  it("アップロード済みの自分の画像を、アイコンにできる。他の項目は変わらない", async () => {
    const key = keyOf(hanako);
    const user = await updateProfile(hanako, { avatarKey: key });
    expect(user).toMatchObject({ id: hanako, nickname: "hanako", avatarKey: key });
    expect((await getProfile(hanako))?.avatarKey).toBe(key);
  });

  it("変更すると、前の画像を保存先から消す。同じ画像の指定では消さない", async () => {
    const first = keyOf(hanako);
    const second = keyOf(hanako, "png");
    await updateProfile(hanako, { avatarKey: first });
    await updateProfile(hanako, { avatarKey: first });
    expect(storage.deleteObjects).not.toHaveBeenCalled();
    await updateProfile(hanako, { avatarKey: second });
    expect(storage.deleteObjects).toHaveBeenCalledWith([first]);
  });

  it("null を渡すと、初期のアイコンに戻り、画像を消す", async () => {
    const key = keyOf(hanako);
    await updateProfile(hanako, { avatarKey: key });
    expect((await updateProfile(hanako, { avatarKey: null })).avatarKey).toBeNull();
    expect(storage.deleteObjects).toHaveBeenCalledWith([key]);
    await updateProfile(hanako, { avatarKey: null }); // くり返しても、エラーにならない
  });

  it("avatarKey を渡さなければ、アイコンは変わらない", async () => {
    const key = keyOf(hanako);
    await updateProfile(hanako, { avatarKey: key });
    await updateProfile(hanako, { bio: "京都が好き" });
    expect((await getProfile(hanako))?.avatarKey).toBe(key);
  });

  it("他の人の画像・形の違うキー・未アップロード・大きさや形式が違うものは INVALID_AVATAR", async () => {
    await expectInvalidAvatar(updateProfile(hanako, { avatarKey: keyOf(taro) }));
    await expectInvalidAvatar(updateProfile(hanako, { avatarKey: "uploads/../../etc/passwd" }));
    await expectInvalidAvatar(updateProfile(hanako, { avatarKey: "x" }));

    vi.mocked(storage.statObject).mockResolvedValueOnce(null);
    await expectInvalidAvatar(updateProfile(hanako, { avatarKey: keyOf(hanako) }));
    vi.mocked(storage.statObject).mockResolvedValueOnce({ size: 6 * 1024 * 1024, contentType: "image/jpeg" });
    await expectInvalidAvatar(updateProfile(hanako, { avatarKey: keyOf(hanako) }));
    vi.mocked(storage.statObject).mockResolvedValueOnce({ size: 100, contentType: "image/svg+xml" });
    await expectInvalidAvatar(updateProfile(hanako, { avatarKey: keyOf(hanako) }));

    expect((await getProfile(hanako))?.avatarKey).toBeNull();
    expect(storage.deleteObjects).not.toHaveBeenCalled();
  });

  it("投稿に使っている写真は、アイコンにできない(消すと投稿の写真も消えてしまうため)", async () => {
    const key = keyOf(hanako);
    await createPost(hanako, {
      startDate: "2026-11-01",
      endDate: "2026-11-01",
      placeName: "嵐山",
      prefectureId: 26,
      body: "よい",
      photoKeys: [key],
    });
    await expectInvalidAvatar(updateProfile(hanako, { avatarKey: key }));
  });

  it("アイコンにしている画像は、投稿の写真にできない", async () => {
    const key = keyOf(hanako);
    await updateProfile(hanako, { avatarKey: key });
    await expect(
      createPost(hanako, {
        startDate: "2026-11-01",
        endDate: "2026-11-01",
        placeName: "嵐山",
        prefectureId: 26,
        body: "よい",
        photoKeys: [key],
      }),
    ).rejects.toMatchObject({ code: "INVALID_PHOTO" });
    expect(await prisma.postMedia.count()).toBe(0);
  });
});
