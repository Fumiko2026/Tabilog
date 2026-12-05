import { describe, expect, it } from "vitest";
import { buildSecurityHeaders } from "@/lib/security-headers";

const toMap = (headers: { key: string; value: string }[]) => new Map(headers.map((h) => [h.key.toLowerCase(), h.value]));
const csp = (production: boolean) =>
  Object.fromEntries(
    toMap(buildSecurityHeaders({ production }))
      .get("content-security-policy")!
      .split(";")
      .map((part) => part.trim().split(/\s+/))
      .map(([name, ...values]) => [name, values]),
  ) as Record<string, string[]>;

describe("セキュリティヘッダー", () => {
  it("基本のヘッダーがそろっている", () => {
    const map = toMap(buildSecurityHeaders({ production: true }));
    expect(map.get("x-content-type-options")).toBe("nosniff");
    expect(map.get("x-frame-options")).toBe("DENY");
    expect(map.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(map.get("permissions-policy")).toContain("camera=()");
    expect(map.get("cross-origin-opener-policy")).toBe("same-origin");
  });

  it("HSTS(HTTPSを強制)は、本番だけ。開発(http)では付けない", () => {
    expect(toMap(buildSecurityHeaders({ production: true })).get("strict-transport-security")).toMatch(/max-age=\d{7,}/);
    expect(toMap(buildSecurityHeaders({ production: false })).has("strict-transport-security")).toBe(false);
  });

  it("CSP: 他サイトの読み込み・埋め込み・フォーム送信を制限する", () => {
    const policy = csp(true);
    expect(policy["default-src"]).toEqual(["'self'"]);
    expect(policy["frame-ancestors"]).toEqual(["'none'"]);
    expect(policy["object-src"]).toEqual(["'none'"]);
    expect(policy["base-uri"]).toEqual(["'self'"]);
    expect(policy["form-action"]).toEqual(["'self'"]);
  });

  it("CSP: 写真の表示・アップロードのため、画像と通信は、自分とS3だけに許可する", () => {
    const policy = csp(true);
    for (const directive of ["img-src", "connect-src"]) {
      expect(policy[directive]).toContain("'self'");
      expect(policy[directive]).toContain("https://*.s3.ap-northeast-1.amazonaws.com");
      expect(policy[directive]).not.toContain("*");
      expect(policy[directive].some((v) => v.startsWith("http://"))).toBe(false);
    }
    expect(policy["img-src"]).toContain("blob:"); // 選んだ写真のプレビュー
  });

  it("CSP: 本番では eval を許さない。開発(ホットリロード)だけ許す。ローカルのS3は開発だけ", () => {
    expect(csp(true)["script-src"]).not.toContain("'unsafe-eval'");
    expect(csp(false)["script-src"]).toContain("'unsafe-eval'");
    expect(csp(true)["connect-src"].join(" ")).not.toContain("localhost");
    expect(csp(false)["connect-src"].join(" ")).toContain("http://localhost:*");
  });

  it("同じWi-Fiのスマホで確認するための接続先(LAN)は、開発のときだけ許可できる。本番では無視する", () => {
    const text = (production: boolean) =>
      toMap(buildSecurityHeaders({ production, lanHost: "192.168.3.76" })).get("content-security-policy")!;
    expect(text(false)).toContain("http://192.168.3.76:9000");
    expect(text(true)).not.toContain("192.168.3.76");
  });
});
