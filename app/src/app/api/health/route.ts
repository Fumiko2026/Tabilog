import { getPrisma } from "@/lib/prisma";

// 稼働確認用。アプリとDBが動いていれば 200 を返す。
// 監視やデプロイ後の確認に使う(個人情報や設定値は返さない)。
export async function GET() {
  try {
    await getPrisma().$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", db: "ok" });
  } catch {
    return Response.json({ status: "error", db: "unavailable" }, { status: 503 });
  }
}
