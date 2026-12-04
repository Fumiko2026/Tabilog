import { getViewerId, unauthorized } from "@/lib/auth/session";
import { checkOrigin, readJsonBody, validationError, withErrorHandling } from "@/lib/http";
import { userErrorResponse } from "@/lib/users/responses";
import { updateProfile } from "@/lib/users/service";
import { profileSchema } from "@/lib/users/validation";

// 自分のプロフィールの変更。対象は、Cookieのトークンの持ち主だけ(他人のものは、変更できない)
export const PATCH = withErrorHandling(async (request) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;
  const userId = await getViewerId(request);
  if (!userId) return unauthorized();

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = profileSchema.safeParse(body.data);
  if (!parsed.success) return validationError(parsed.error);

  try {
    return Response.json({ user: await updateProfile(userId, parsed.data) });
  } catch (error) {
    return userErrorResponse(error);
  }
});
