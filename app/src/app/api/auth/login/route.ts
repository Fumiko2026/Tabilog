import { buildAuthCookies } from "@/lib/auth/cookies";
import { authErrorResponse } from "@/lib/auth/responses";
import { loginUser } from "@/lib/auth/service";
import { loginSchema } from "@/lib/auth/validation";
import { checkOrigin, readJsonBody, validationError, withCookies, withErrorHandling } from "@/lib/http";

export const POST = withErrorHandling(async (request) => {
  const blocked = checkOrigin(request);
  if (blocked) return blocked;

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = loginSchema.safeParse(body.data);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const { user, tokens } = await loginUser(parsed.data);
    return withCookies(Response.json({ user }), buildAuthCookies(tokens));
  } catch (error) {
    return authErrorResponse(error);
  }
});
