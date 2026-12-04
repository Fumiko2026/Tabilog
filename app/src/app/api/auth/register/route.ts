import { buildAuthCookies } from "@/lib/auth/cookies";
import { authErrorResponse } from "@/lib/auth/responses";
import { registerUser } from "@/lib/auth/service";
import { registerSchema } from "@/lib/auth/validation";
import { checkOrigin, readJsonBody, validationError, withCookies, withErrorHandling } from "@/lib/http";

// 新規登録。成功したら、そのままログイン状態にする
export const POST = withErrorHandling(async (request) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = registerSchema.safeParse(body.data);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const { user, tokens } = await registerUser(parsed.data);
    return withCookies(Response.json({ user }, { status: 201 }), buildAuthCookies(tokens));
  } catch (error) {
    return authErrorResponse(error);
  }
});
