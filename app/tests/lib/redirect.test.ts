import { describe, expect, it } from "vitest";
import { getSafeRedirectPath } from "@/lib/redirect";

// ログイン後の戻り先(?next=...)を、安全な「自分のサイト内のパス」だけに限定する。
// 外部サイトへ飛ばされる攻撃(オープンリダイレクト)を防ぐ
describe("ログイン後の戻り先", () => {
  it("指定がなければ、トップページ", () => {
    expect(getSafeRedirectPath(undefined)).toBe("/");
    expect(getSafeRedirectPath(null)).toBe("/");
    expect(getSafeRedirectPath("")).toBe("/");
  });

  it("サイト内のパスは、そのまま使える(クエリも)", () => {
    expect(getSafeRedirectPath("/posts/abc")).toBe("/posts/abc");
    expect(getSafeRedirectPath("/search?q=kyoto&region=5")).toBe("/search?q=kyoto&region=5");
  });

  it("他のサイトへのURLは、トップページにする", () => {
    expect(getSafeRedirectPath("https://evil.example.com")).toBe("/");
    expect(getSafeRedirectPath("http://evil.example.com/path")).toBe("/");
    expect(getSafeRedirectPath("//evil.example.com")).toBe("/");
    expect(getSafeRedirectPath("/\\evil.example.com")).toBe("/");
    expect(getSafeRedirectPath("\\\\evil.example.com")).toBe("/");
  });

  it("javascript: などの特殊なURLは、トップページにする", () => {
    expect(getSafeRedirectPath("javascript:alert(1)")).toBe("/");
    expect(getSafeRedirectPath("data:text/html,<script>1</script>")).toBe("/");
  });

  it("ログイン・登録の画面自身や、APIには戻さない(無限ループ防止)", () => {
    expect(getSafeRedirectPath("/login")).toBe("/");
    expect(getSafeRedirectPath("/register?next=/")).toBe("/");
    expect(getSafeRedirectPath("/api/auth/me")).toBe("/");
  });

  it("改行や制御文字を含むものは、トップページにする", () => {
    expect(getSafeRedirectPath("/posts\r\nLocation: https://evil.example.com")).toBe("/");
    expect(getSafeRedirectPath("/posts\n/x")).toBe("/");
  });
});
