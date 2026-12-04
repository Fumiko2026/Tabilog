import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRequestContext, log, runWithContext } from "@/lib/logger";

let lines: { stream: "out" | "err"; entry: Record<string, unknown> }[];

beforeEach(() => {
  lines = [];
  vi.stubEnv("LOG_LEVEL", "info");
  vi.spyOn(console, "log").mockImplementation((text: string) => void lines.push({ stream: "out", entry: JSON.parse(text) }));
  vi.spyOn(console, "error").mockImplementation((text: string) => void lines.push({ stream: "err", entry: JSON.parse(text) }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("構造化ログ", () => {
  it("1行のJSONで、時刻・レベル・イベント名・項目を出す。エラーは標準エラー出力へ", () => {
    log.info("post.created", { postId: "p1" });
    log.error("db.failed", { reason: "timeout" });
    expect(lines[0].stream).toBe("out");
    expect(lines[0].entry).toMatchObject({ level: "info", event: "post.created", postId: "p1" });
    expect(new Date(lines[0].entry.time as string).getTime()).not.toBeNaN();
    expect(lines[1].stream).toBe("err");
    expect(lines[1].entry).toMatchObject({ level: "error", event: "db.failed" });
  });

  it("リクエストのID・ユーザーIDを、処理の途中の呼び出しにも自動でつける", () => {
    runWithContext({ requestId: "req-1" }, () => {
      getRequestContext()!.userId = "u1";
      log.warn("auth.login_failed");
    });
    log.info("outside");
    expect(lines[0].entry).toMatchObject({ requestId: "req-1", userId: "u1" });
    expect(lines[1].entry).not.toHaveProperty("requestId");
  });

  it("パスワード・トークン・Cookie・メールなどの項目は、値を出さない(入れ子も)", () => {
    log.info("x", {
      password: "tabi2026go",
      accessToken: "aaa.bbb.ccc",
      refresh_token: "r",
      cookie: "access_token=zzz",
      Authorization: "Bearer zzz",
      email: "hanako@example.com",
      secret: "s",
      nested: { passwordHash: "$argon2", ok: "keep" },
    });
    const text = JSON.stringify(lines[0].entry);
    for (const secret of ["tabi2026go", "aaa.bbb.ccc", "access_token=zzz", "Bearer zzz", "hanako@example.com", "$argon2"]) {
      expect(text).not.toContain(secret);
    }
    expect(lines[0].entry.nested).toMatchObject({ ok: "keep" });
  });

  it("文字列の中のメールアドレスも伏せる。長い文字列は切り詰める", () => {
    log.error("x", { message: "duplicate key hanako@example.com", long: "あ".repeat(1000) });
    expect(lines[0].entry.message).toBe("duplicate key [email]");
    expect((lines[0].entry.long as string).length).toBeLessThanOrEqual(301);
  });

  it("Errorは、名前とメッセージだけを出す(スタックは出さない)", () => {
    log.error("x", { error: new TypeError("boom") });
    expect(lines[0].entry.error).toEqual({ name: "TypeError", message: "boom" });
  });

  it("LOG_LEVEL より低いレベルは出さない。silent なら何も出さない", () => {
    vi.stubEnv("LOG_LEVEL", "warn");
    log.info("quiet");
    log.warn("loud");
    expect(lines.map((l) => l.entry.event)).toEqual(["loud"]);
    vi.stubEnv("LOG_LEVEL", "silent");
    log.error("none");
    expect(lines).toHaveLength(1);
  });
});
