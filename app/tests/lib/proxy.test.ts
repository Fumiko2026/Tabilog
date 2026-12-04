import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { createAccessToken } from "@/lib/auth/tokens";
import { getSafeRedirectPath } from "@/lib/redirect";
import { proxy } from "@/proxy";

// ログインが必要なページを、ログインしていない人が開いたとき、画面を出す前に「ログイン状態の確認」ページへ回す。
// (リフレッシュトークンのCookieは /api/auth にしか送られないため、Proxyでは更新できない。
//  更新は、確認ページ(/session)の画面側で行う)
function request(path: string, accessToken?: string): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: accessToken ? { cookie: `access_token=${accessToken}` } : {},
  });
}

describe("ログインが必要なページの入口(Proxy)", () => {
  it("有効なアクセストークンがあれば、そのまま通す", async () => {
    const token = await createAccessToken("user-1");
    const response = await proxy(request("/posts/new", token));
    expect(response.headers.get("location")).toBeNull();
  });

  it("アクセストークンがなければ、確認ページへ回す(元のパスを覚えておく)", async () => {
    const response = await proxy(request("/posts/abc/edit"));
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/session");
    expect(location.searchParams.get("next")).toBe("/posts/abc/edit");
  });

  it("壊れた・期限切れのトークンも、同じく確認ページへ回す", async () => {
    const response = await proxy(request("/posts/new", "not-a-jwt"));
    expect(new URL(response.headers.get("location")!).pathname).toBe("/session");
  });

  it("クエリも、戻り先に含める", async () => {
    const response = await proxy(request("/posts/new?place=kyoto"));
    const location = new URL(response.headers.get("location")!);
    expect(location.searchParams.get("next")).toBe("/posts/new?place=kyoto");
  });

  it("確認ページ自身は、戻り先にしない(無限ループ防止)", () => {
    expect(getSafeRedirectPath("/session?next=/")).toBe("/");
  });
});
