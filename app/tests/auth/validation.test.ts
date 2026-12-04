import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/auth/validation";

// API設計書「入力の制限」のルール
describe("新規登録の入力検証", () => {
  const valid = { email: "hanako@example.com", password: "tabi2026go", nickname: "はなこ" };

  it("正しい入力なら通る", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("メールは小文字にそろえ、前後の空白を除く", () => {
    const result = registerSchema.parse({ ...valid, email: "  HanaKo@Example.COM " });
    expect(result.email).toBe("hanako@example.com");
  });

  it("メールの形式でなければ通らない", () => {
    expect(registerSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
  });

  it("パスワードは8文字以上", () => {
    expect(registerSchema.safeParse({ ...valid, password: "abc123" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: "abcd1234" }).success).toBe(true);
  });

  it("パスワードは、英字と数字を両方含む", () => {
    expect(registerSchema.safeParse({ ...valid, password: "abcdefghij" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: "1234567890" }).success).toBe(false);
  });

  it("パスワードは72文字まで", () => {
    expect(registerSchema.safeParse({ ...valid, password: "a1".repeat(36) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, password: "a1".repeat(36) + "a" }).success).toBe(false);
  });

  it("ニックネームは2〜20字(前後の空白は除く)", () => {
    expect(registerSchema.safeParse({ ...valid, nickname: "あ" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, nickname: "あい" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, nickname: "あ".repeat(20) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, nickname: "あ".repeat(21) }).success).toBe(false);
    expect(registerSchema.parse({ ...valid, nickname: "  はなこ  " }).nickname).toBe("はなこ");
    expect(registerSchema.safeParse({ ...valid, nickname: "   あ   " }).success).toBe(false);
  });

  it("項目が足りなければ通らない", () => {
    expect(registerSchema.safeParse({ email: valid.email }).success).toBe(false);
    expect(registerSchema.safeParse({}).success).toBe(false);
    expect(registerSchema.safeParse(null).success).toBe(false);
  });

  it("文字列以外(オブジェクトなど)は通らない", () => {
    expect(registerSchema.safeParse({ ...valid, password: { $ne: "" } }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, email: ["a@example.com"] }).success).toBe(false);
  });
});

describe("ログインの入力検証", () => {
  it("メールとパスワードがあれば通る(パスワードの強さは、ここでは検証しない)", () => {
    expect(loginSchema.safeParse({ email: "a@example.com", password: "x" }).success).toBe(true);
  });

  it("メールは小文字にそろえる", () => {
    expect(loginSchema.parse({ email: "A@Example.com", password: "x" }).email).toBe("a@example.com");
  });

  it("どちらかが欠けていれば通らない", () => {
    expect(loginSchema.safeParse({ email: "a@example.com" }).success).toBe(false);
    expect(loginSchema.safeParse({ password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@example.com", password: "" }).success).toBe(false);
  });
});
