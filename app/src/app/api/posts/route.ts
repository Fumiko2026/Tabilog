import { getViewerId, unauthorized } from "@/lib/auth/session";
import { checkOrigin, readJsonBody, validationError, withErrorHandling } from "@/lib/http";
import { postErrorResponse } from "@/lib/posts/responses";
import { createPost, listPosts } from "@/lib/posts/service";
import { listQuerySchema, postInputSchema } from "@/lib/posts/validation";

// 投稿一覧(未ログインでも見られる。feed=following だけログインが必要)
export const GET = withErrorHandling(async (request) => {
  const query = listQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return validationError(query.error);

  try {
    return Response.json(await listPosts(query.data, await getViewerId(request)));
  } catch (error) {
    return postErrorResponse(error);
  }
});

// 投稿を作る(ログイン必須)。投稿者は、Cookieのトークンから決める(リクエストの内容は信用しない)
export const POST = withErrorHandling(async (request) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;

  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = postInputSchema.safeParse(body.data);
  if (!parsed.success) return validationError(parsed.error);

  try {
    return Response.json({ post: await createPost(userId, parsed.data) }, { status: 201 });
  } catch (error) {
    return postErrorResponse(error);
  }
});
