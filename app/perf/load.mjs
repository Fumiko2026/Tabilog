// 簡易パフォーマンステスト(追加パッケージなし)。
// 使い方: node perf/load.mjs seed   … テスト用DBに、ユーザー50人・投稿500件(写真2枚つき)を作る
//         node perf/load.mjs run    … 起動中のアプリ(既定 http://localhost:3100)に、同時アクセスをかけて計測する
// 必ず、テスト用DB(名前が _test で終わるもの)に対してだけ実行する。
import "dotenv/config";
import pg from "pg";

const BASE = process.env.PERF_BASE_URL ?? "http://localhost:3100";
const CONCURRENCY = Number(process.env.PERF_CONCURRENCY ?? 50); // 同時に送る数
const REQUESTS = Number(process.env.PERF_REQUESTS ?? 500); // 1シナリオあたりの総数
const P95_LIMIT_MS = Number(process.env.PERF_P95_MS ?? 500);

function testDbUrl() {
  const url = new URL(process.env.DATABASE_URL ?? "postgresql://tabilog:tabilog@localhost:5434/tabilog");
  url.pathname = "/tabilog_test";
  url.search = "";
  return url.toString();
}

async function seed() {
  const client = new pg.Client({ connectionString: testDbUrl() });
  await client.connect();
  try {
    if (!(await client.query("select current_database() as db")).rows[0].db.endsWith("_test")) throw new Error("テスト用DB以外には実行しません");
    await client.query("delete from users where email like 'perf-%@example.com'");
    await client.query(`insert into users (id, email, password_hash, nickname, updated_at)
      select gen_random_uuid(), 'perf-'||g||'@example.com', 'x', 'perf'||g, now() from generate_series(1,50) g`);
    await client.query(`insert into posts (id, user_id, start_date, end_date, place_name, prefecture_id, body, created_at, updated_at)
      select gen_random_uuid(), (select id from users where nickname = 'perf'||(1 + g % 50)), '2026-11-01', '2026-11-02',
             '性能確認の場所 '||g, 1 + g % 47, '性能テスト用の投稿です。'||g, now() - (g || ' minutes')::interval, now()
      from generate_series(1,500) g`);
    await client.query(`insert into post_media (id, post_id, kind, storage_key, sort_order)
      select gen_random_uuid(), p.id, 'photo', 'uploads/perf/'||p.id||'-'||n||'.jpg', n
      from posts p, generate_series(0,1) n where p.place_name like '性能確認の場所 %'`);
    await client.query(`insert into likes (user_id, post_id)
      select u.id, p.id from users u join posts p on p.place_name like '性能確認の場所 %' where u.email like 'perf-%' and (length(u.nickname) + length(p.body)) % 5 = 0
      on conflict do nothing`);
    const count = (await client.query("select count(*)::int as n from posts where place_name like '性能確認の場所 %'")).rows[0].n;
    console.log(`投稿 ${count} 件を用意しました`);
  } finally {
    await client.end();
  }
}

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];

async function scenario(name, path) {
  const times = [];
  let failures = 0;
  let next = 0;
  const started = performance.now();
  async function worker() {
    while (next++ < REQUESTS) {
      const t = performance.now();
      try {
        const response = await fetch(BASE + path);
        await response.arrayBuffer();
        if (!response.ok) failures++;
      } catch {
        failures++;
      }
      times.push(performance.now() - t);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const seconds = (performance.now() - started) / 1000;
  times.sort((a, b) => a - b);
  const result = {
    シナリオ: name,
    件数: times.length,
    失敗: failures,
    "req/秒": Math.round(times.length / seconds),
    "p50(ms)": Math.round(percentile(times, 50)),
    "p95(ms)": Math.round(percentile(times, 95)),
    "p99(ms)": Math.round(percentile(times, 99)),
    "最大(ms)": Math.round(times.at(-1)),
  };
  return result;
}

async function run() {
  const list = await (await fetch(`${BASE}/api/posts?limit=20`)).json();
  if (!list.posts?.length) throw new Error("投稿がありません。先に seed を実行してください");
  const id = list.posts[0].id;
  console.log(`対象: ${BASE} / 同時接続 ${CONCURRENCY} / 各 ${REQUESTS} 件\n`);
  await scenario("ウォームアップ", "/api/posts?limit=20"); // 最初の遅さ(初期化)を、計測に含めない
  const scenarios = [
    ["タイムライン取得(20件)", "/api/posts?limit=20"],
    ["タイムライン2ページ目", `/api/posts?limit=20&cursor=${encodeURIComponent(list.nextCursor)}`],
    ["キーワード検索", `/api/posts?q=${encodeURIComponent("性能確認")}`],
    ["都道府県で絞り込み", "/api/posts?prefecture=13"],
    ["投稿詳細", `/api/posts/${id}`],
    ["コメント一覧", `/api/posts/${id}/comments`],
    ["トップページ(HTML)", "/"],
  ];
  const results = [];
  for (const [name, path] of scenarios) results.push(await scenario(name, path));
  console.table(results);
  const bad = results.filter((r) => r.失敗 > 0 || r["p95(ms)"] > P95_LIMIT_MS);
  if (bad.length) {
    console.error(`基準(失敗0件・p95 ${P95_LIMIT_MS}ms以内)を満たしていません:`, bad.map((r) => r.シナリオ).join(", "));
    process.exit(1);
  }
  console.log(`すべて基準(失敗0件・p95 ${P95_LIMIT_MS}ms以内)を満たしました`);
}

const mode = process.argv[2];
if (mode === "seed") await seed();
else if (mode === "run") await run();
else console.log("使い方: node perf/load.mjs seed | run");
