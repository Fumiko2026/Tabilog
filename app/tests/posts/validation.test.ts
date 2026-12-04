import { describe, expect, it } from "vitest";
import { listQuerySchema, postInputSchema } from "@/lib/posts/validation";

const valid = {
  startDate: "2026-11-01",
  endDate: "2026-11-03",
  placeName: "嵐山の竹林",
  prefectureId: 26,
  body: "朝いちばんに行くと、静かでおすすめです。",
};

describe("投稿の入力", () => {
  it("正しい入力は通る", () => {
    expect(postInputSchema.safeParse(valid).success).toBe(true);
  });

  it("日帰り(開始日と終了日が同じ)でもよい", () => {
    expect(postInputSchema.safeParse({ ...valid, endDate: valid.startDate }).success).toBe(true);
  });

  it("終了日が開始日より前なら拒否する", () => {
    const result = postInputSchema.safeParse({ ...valid, endDate: "2026-10-31" });
    expect(result.success).toBe(false);
  });

  it("存在しない日付や、形式の違う日付を拒否する", () => {
    expect(postInputSchema.safeParse({ ...valid, startDate: "2026-02-30" }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...valid, startDate: "2026/11/01" }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...valid, endDate: "" }).success).toBe(false);
  });

  it("行った所は、1〜100字(前後の空白は除く)", () => {
    expect(postInputSchema.safeParse({ ...valid, placeName: "   " }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...valid, placeName: "あ".repeat(100) }).success).toBe(true);
    expect(postInputSchema.safeParse({ ...valid, placeName: "あ".repeat(101) }).success).toBe(false);
  });

  it("おすすめポイントは、1〜100字。絵文字を1文字と数える", () => {
    expect(postInputSchema.safeParse({ ...valid, body: "" }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...valid, body: "🌸".repeat(100) }).success).toBe(true);
    expect(postInputSchema.safeParse({ ...valid, body: "あ".repeat(101) }).success).toBe(false);
  });

  it("都道府県は、1〜47の整数", () => {
    expect(postInputSchema.safeParse({ ...valid, prefectureId: 0 }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...valid, prefectureId: 48 }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...valid, prefectureId: 1.5 }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...valid, prefectureId: "26" }).success).toBe(false);
  });
});

describe("投稿一覧の条件", () => {
  const parse = (query: string) => listQuerySchema.safeParse(Object.fromEntries(new URLSearchParams(query)));

  it("何も指定しなければ、全体・20件", () => {
    expect(parse("")).toMatchObject({ success: true, data: { feed: "all", limit: 20 } });
  });

  it("数字の条件は、文字から数値に変える", () => {
    const result = parse("region=5&prefecture=26&limit=10");
    expect(result).toMatchObject({ success: true, data: { region: 5, prefecture: 26, limit: 10 } });
  });

  it("件数は、1〜50", () => {
    expect(parse("limit=0").success).toBe(false);
    expect(parse("limit=51").success).toBe(false);
  });

  it("feed は all か following だけ", () => {
    expect(parse("feed=following").success).toBe(true);
    expect(parse("feed=other").success).toBe(false);
  });

  it("キーワードは、前後の空白を除き、50字まで。空なら指定なし", () => {
    expect(parse("q=%20%E4%BA%AC%E9%83%BD%20")).toMatchObject({ data: { q: "京都" } });
    expect(parse("q=%20%20")).toMatchObject({ success: true, data: { q: undefined } });
    expect(parse(`q=${"a".repeat(51)}`).success).toBe(false);
  });

  it("userId は、UUIDの形式だけ", () => {
    expect(parse("userId=abc").success).toBe(false);
    expect(parse("userId=3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11").success).toBe(true);
  });
});

describe("投稿の写真(キー)の入力", () => {
  const key = (n: number) => `uploads/3f2b8a52-6f0e-4a55-9a2f-0a9e7b1c1d11/00000000-0000-4000-8000-00000000000${n}.jpg`;

  it("省略できる。4枚までなら通る", () => {
    expect(postInputSchema.safeParse(valid).success).toBe(true);
    expect(postInputSchema.safeParse({ ...valid, photoKeys: [] }).success).toBe(true);
    expect(postInputSchema.safeParse({ ...valid, photoKeys: [1, 2, 3, 4].map(key) }).success).toBe(true);
  });

  it("5枚以上や、文字列でないものは拒否する", () => {
    expect(postInputSchema.safeParse({ ...valid, photoKeys: [1, 2, 3, 4, 5].map(key) }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...valid, photoKeys: [123] }).success).toBe(false);
  });
});
