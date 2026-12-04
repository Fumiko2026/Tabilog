import { getPrisma } from "@/lib/prisma";
import { withErrorHandling } from "@/lib/http";

// 地方と、その都道府県の一覧(投稿フォーム・絞り込み用)。固定データなので、ログインは不要
export const GET = withErrorHandling(async () => {
  const regions = await getPrisma().region.findMany({
    orderBy: { id: "asc" },
    select: { id: true, name: true, prefectures: { orderBy: { id: "asc" }, select: { id: true, name: true } } },
  });
  return Response.json({ regions });
});
