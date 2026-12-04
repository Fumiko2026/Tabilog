import { ACCESS_COOKIE, readCookie } from "@/lib/auth/cookies";
import { getCurrentUser } from "@/lib/auth/service";
import { errorResponse, withErrorHandling } from "@/lib/http";

// ログイン中のユーザー情報(画面のヘッダー表示などに使う)
export const GET = withErrorHandling(async (request) => {
  const user = await getCurrentUser(readCookie(request, ACCESS_COOKIE) ?? "");
  if (!user) {
    return errorResponse(401, "UNAUTHORIZED", "ログインが必要です");
  }
  return Response.json({ user });
});
