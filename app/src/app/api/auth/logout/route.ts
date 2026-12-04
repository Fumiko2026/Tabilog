import { REFRESH_COOKIE, buildClearCookies, readCookie } from "@/lib/auth/cookies";
import { logoutSession } from "@/lib/auth/service";
import { checkOrigin, withCookies, withErrorHandling } from "@/lib/http";

// ログアウト。トークンが無効でも、Cookieが無くても、成功として返す
export const POST = withErrorHandling(async (request) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;

  await logoutSession(readCookie(request, REFRESH_COOKIE) ?? "");
  return withCookies(Response.json({ ok: true }), buildClearCookies());
});
