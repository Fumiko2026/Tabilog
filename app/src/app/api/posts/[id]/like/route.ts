import { getViewerId, unauthorized } from "@/lib/auth/session";
import { engagementErrorResponse } from "@/lib/engagement/responses";
import { likePost, unlikePost } from "@/lib/engagement/service";
import { checkOrigin, withErrorHandling } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

// いいねする(ログイン必須。くり返しても、同じ結果)
export const PUT = withErrorHandling<Context>(async (request, { params }) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;
  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  try {
    return Response.json(await likePost(userId, (await params).id));
  } catch (error) {
    return engagementErrorResponse(error);
  }
});

// いいねを取り消す(ログイン必須。くり返しても、同じ結果)
export const DELETE = withErrorHandling<Context>(async (request, { params }) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;
  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  try {
    return Response.json(await unlikePost(userId, (await params).id));
  } catch (error) {
    return engagementErrorResponse(error);
  }
});
