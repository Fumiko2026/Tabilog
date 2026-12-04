import { getViewerId, unauthorized } from "@/lib/auth/session";
import { engagementErrorResponse } from "@/lib/engagement/responses";
import { deleteComment } from "@/lib/engagement/service";
import { checkOrigin, withErrorHandling } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

// コメントの削除(書いた本人のみ)
export const DELETE = withErrorHandling<Context>(async (request, { params }) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;
  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  try {
    await deleteComment(userId, (await params).id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return engagementErrorResponse(error);
  }
});
