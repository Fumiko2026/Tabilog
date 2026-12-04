import { REFRESH_COOKIE, buildAuthCookies, readCookie } from "@/lib/auth/cookies";
import { authErrorResponse } from "@/lib/auth/responses";
import { refreshSession } from "@/lib/auth/service";
import { checkOrigin, withCookies, withErrorHandling } from "@/lib/http";

// リフレッシュトークンで、新しいトークンを発行する(ローテーション)
export const POST = withErrorHandling(async (request) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;

  try {
    const { tokens } = await refreshSession(readCookie(request, REFRESH_COOKIE) ?? "");
    return withCookies(Response.json({ ok: true }), buildAuthCookies(tokens));
  } catch (error) {
    return authErrorResponse(error);
  }
});
