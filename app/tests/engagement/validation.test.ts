import { describe, expect, it } from "vitest";
import { commentInputSchema, commentListQuerySchema } from "@/lib/engagement/validation";

describe("コメントの入力", () => {
  it("1〜100字(前後の空白は除く。絵文字は1文字)", () => {
    expect(commentInputSchema.safeParse({ body: "いいね" }).success).toBe(true);
    expect(commentInputSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(commentInputSchema.safeParse({ body: "" }).success).toBe(false);
    expect(commentInputSchema.safeParse({ body: "🌸".repeat(100) }).success).toBe(true);
    expect(commentInputSchema.safeParse({ body: "あ".repeat(101) }).success).toBe(false);
    expect(commentInputSchema.safeParse({}).success).toBe(false);
    expect(commentInputSchema.safeParse({ body: 1 }).success).toBe(false);
  });
});

describe("コメント一覧の条件", () => {
  const parse = (query: string) => commentListQuerySchema.safeParse(Object.fromEntries(new URLSearchParams(query)));

  it("初期値は20件。1〜50件まで", () => {
    expect(parse("")).toMatchObject({ success: true, data: { limit: 20 } });
    expect(parse("limit=50").success).toBe(true);
    expect(parse("limit=0").success).toBe(false);
    expect(parse("limit=51").success).toBe(false);
  });
});
