import { errorResponse, withErrorHandling } from "@/lib/http";
import { getPrisma } from "@/lib/prisma";
import { getViewUrl } from "@/lib/storage";

type Context = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// アイコン画像の表示。期限つきの表示用URLへ転送する(未ログインでも見られる)。
// 画面側は、?v=(画像のキー)を付けて呼ぶので、アイコンを変えると、キャッシュも新しくなる
export const GET = withErrorHandling<Context>(async (_request, { params }) => {
  const { id } = await params;
  const user = UUID.test(id)
    ? await getPrisma().user.findUnique({ where: { id }, select: { avatarKey: true } })
    : null;
  if (!user?.avatarKey) {
    return errorResponse(404, "NOT_FOUND", "アイコン画像が見つかりません");
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: await getViewUrl(user.avatarKey),
      // 転送先のURLは、2時間で期限が切れる。それより短く、キャッシュする
      "Cache-Control": "public, max-age=1800",
    },
  });
});
