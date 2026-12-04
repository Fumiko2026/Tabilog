import { z } from "zod";
import { getViewerId, unauthorized } from "@/lib/auth/session";
import { checkOrigin, readJsonBody, validationError, withErrorHandling } from "@/lib/http";
import { createUploadTicket, UnsupportedMediaTypeError } from "@/lib/storage";

const schema = z.object({ contentType: z.string().max(100) });

// 写真のアップロード用の「署名つきPOST」を発行する(ログイン必須)。
// 画面は、これを使って、S3へ直接アップロードし、返ってきた key を、投稿作成のAPIに送る
export const POST = withErrorHandling(async (request) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;

  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = schema.safeParse(body.data);
  if (!parsed.success) return validationError(parsed.error);

  try {
    return Response.json(await createUploadTicket(userId, parsed.data.contentType));
  } catch (error) {
    if (error instanceof UnsupportedMediaTypeError) {
      return Response.json(
        { error: { code: "UNSUPPORTED_MEDIA_TYPE", message: error.message, fields: { contentType: error.message } } },
        { status: 400 },
      );
    }
    throw error;
  }
});
