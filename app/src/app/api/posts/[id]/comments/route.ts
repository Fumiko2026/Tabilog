import { getViewerId, unauthorized } from "@/lib/auth/session";
import { engagementErrorResponse } from "@/lib/engagement/responses";
import { createComment, listComments } from "@/lib/engagement/service";
import { commentInputSchema, commentListQuerySchema } from "@/lib/engagement/validation";
import { checkOrigin, readJsonBody, validationError, withErrorHandling } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

// コメント一覧(古い順。未ログインでも見られる)
export const GET = withErrorHandling<Context>(async (request, { params }) => {
  const query = commentListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return validationError(query.error);

  try {
    return Response.json(await listComments((await params).id, query.data));
  } catch (error) {
    return engagementErrorResponse(error);
  }
});

// コメントを書く(ログイン必須。書き手は、ログイン中の本人で固定)
export const POST = withErrorHandling<Context>(async (request, { params }) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;
  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = commentInputSchema.safeParse(body.data);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const comment = await createComment(userId, (await params).id, parsed.data.body);
    return Response.json({ comment }, { status: 201 });
  } catch (error) {
    return engagementErrorResponse(error);
  }
});
