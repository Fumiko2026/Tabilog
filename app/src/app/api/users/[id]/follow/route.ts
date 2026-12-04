import { getViewerId, unauthorized } from "@/lib/auth/session";
import { checkOrigin, withErrorHandling } from "@/lib/http";
import { follow, unfollow } from "@/lib/users/service";
import { userErrorResponse } from "@/lib/users/responses";

type Context = { params: Promise<{ id: string }> };

// フォローする(ログイン必須。くり返しても、同じ結果)
export const PUT = withErrorHandling<Context>(async (request, { params }) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;
  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  try {
    await follow(userId, (await params).id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return userErrorResponse(error);
  }
});

// フォローをやめる(ログイン必須。くり返しても、同じ結果)
export const DELETE = withErrorHandling<Context>(async (request, { params }) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;
  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  await unfollow(userId, (await params).id);
  return new Response(null, { status: 204 });
});
