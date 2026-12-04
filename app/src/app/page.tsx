import { Suspense } from "react";
import { connection } from "next/server";
import { getPrisma } from "@/lib/prisma";

// 工程5の動作確認用ページ(本番のタイムラインに置き換える)。
// DBは、リクエストが来たときに読む(ビルド時には読まない)。
async function RegionList() {
  await connection();
  const regions = await getPrisma().region.findMany({
    orderBy: { id: "asc" },
    include: { _count: { select: { prefectures: true } } },
  });

  return (
    <ul className="mt-4 space-y-1">
      {regions.map((region) => (
        <li key={region.id}>
          {region.name}({region._count.prefectures}都道府県)
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Tabilog in Japan</h1>
      <p className="mt-2 text-zinc-600">
        動作確認ページ: アプリとデータベースがつながっています。
      </p>
      <Suspense fallback={<p className="mt-4">読み込み中…</p>}>
        <RegionList />
      </Suspense>
    </main>
  );
}
