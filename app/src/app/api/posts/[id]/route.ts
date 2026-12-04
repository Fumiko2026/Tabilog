import { getViewerId, unauthorized } from "@/lib/auth/session";
import { checkOrigin, errorResponse, readJsonBody, validationError, withErrorHandling } from "@/lib/http";
import { postErrorResponse } from "@/lib/posts/responses";
import { deletePost, getPost, updatePost } from "@/lib/posts/service";
import { postInputSchema } from "@/lib/posts/validation";

type Context = { params: Promise<{ id: string }> };

// 投稿1件(未ログインでも見られる)
export const GET = withErrorHandling<Context>(async (request, { params }) => {
  const { id } = await params;
  const post = await getPost(id, await getViewerId(request));
  if (!post) return errorResponse(404, "NOT_FOUND", "投稿が見つかりません");
  return Response.json({ post });
});

// 投稿の編集(本人のみ)
export const PATCH = withErrorHandling<Context>(async (request, { params }) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;

  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = postInputSchema.safeParse(body.data);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const { id } = await params;
    return Response.json({ post: await updatePost(id, userId, parsed.data) });
  } catch (error) {
    return postErrorResponse(error);
  }
});

// 投稿の削除(本人のみ)
export const DELETE = withErrorHandling<Context>(async (request, { params }) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;

  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  try {
    const { id } = await params;
    await deletePost(id, userId); // 写真のファイル削除は、写真の保存を作るときに追加する
    return new Response(null, { status: 204 });
  } catch (error) {
    return postErrorResponse(error);
  }
});
