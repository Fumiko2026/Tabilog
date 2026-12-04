import { z } from "zod";
import { validationError, withErrorHandling } from "@/lib/http";
import { searchUsers } from "@/lib/users/service";

const querySchema = z.object({
  q: z
    .string({ error: "キーワードを入力してください" })
    .trim()
    .min(1, "キーワードを入力してください")
    .max(50, "キーワードは50字以内で入力してください"),
});

// ユーザー検索(ニックネーム)。未ログインでも使える
export const GET = withErrorHandling(async (request) => {
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return validationError(parsed.error);
  return Response.json({ users: await searchUsers(parsed.data.q) });
});
