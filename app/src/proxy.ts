import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/tokens";

/**
 * ログインが必要なページの入口。画面を出す前の「軽い確認」だけを行う。
 * アクセストークン(15分)が有効ならそのまま通す。そうでなければ、
 * ログイン状態の確認ページ(/session)へ回す。そこで、リフレッシュトークンによる更新を試し、
 * 成功すれば元のページへ、失敗すればログイン画面へ進む。
 * ※ 本当の権限チェックは、各APIで必ず行う(Proxyだけに頼らない)
 */
export async function proxy(request: NextRequest) {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (token && (await verifyAccessToken(token))) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  const next = url.pathname + url.search;
  url.pathname = "/session";
  url.search = "";
  url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

// ログインが必要なページ(画面ができたら、ここに足していく)
export const config = {
  matcher: ["/posts/new", "/posts/:id/edit", "/settings/:path*"],
};
