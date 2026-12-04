import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("パスワードのハッシュ化", () => {
  it("平文とは違う、argon2idのハッシュになる", async () => {
    const hash = await hashPassword("correct-horse-1");
    expect(hash).not.toContain("correct-horse-1");
    expect(hash.startsWith("$argon2id$")).toBe(true);
  });

  it("同じパスワードでも、毎回違うハッシュになる(ソルトが入る)", async () => {
    const a = await hashPassword("correct-horse-1");
    const b = await hashPassword("correct-horse-1");
    expect(a).not.toBe(b);
  });

  it("正しいパスワードなら、照合に成功する", async () => {
    const hash = await hashPassword("correct-horse-1");
    expect(await verifyPassword(hash, "correct-horse-1")).toBe(true);
  });

  it("違うパスワードなら、照合に失敗する", async () => {
    const hash = await hashPassword("correct-horse-1");
    expect(await verifyPassword(hash, "correct-horse-2")).toBe(false);
  });

  it("壊れたハッシュでも、エラーにならず、照合失敗になる", async () => {
    expect(await verifyPassword("not-a-hash", "anything")).toBe(false);
    expect(await verifyPassword("", "anything")).toBe(false);
  });
});
