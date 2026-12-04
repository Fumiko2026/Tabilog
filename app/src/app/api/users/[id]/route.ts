import { getViewerId } from "@/lib/auth/session";
import { errorResponse, withErrorHandling } from "@/lib/http";
import { getProfile } from "@/lib/users/service";

// プロフィール(未ログインでも見られる)
export const GET = withErrorHandling<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const { id } = await params;
  const profile = await getProfile(id, await getViewerId(request));
  if (!profile) return errorResponse(404, "NOT_FOUND", "ユーザーが見つかりません");
  return Response.json({ profile });
});
