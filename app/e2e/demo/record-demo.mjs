// デモ動画の撮影用スクリプト(テストではありません)。iPhone の画面サイズで、台本どおりに操作して録画する。
//
// 使い方(app フォルダで):
//   1. デモ用のDB(tabilog_demo)を用意し、DATABASE_URL をそれに向けて、開発サーバーを起動しておく
//   2. ほかの人の投稿(ゆうこ・はな)を、あらかじめ入れておく
//   3. DEMO_MODE=record node e2e/demo/record-demo.mjs   … 録画する(DEMO_MODE=warm なら、録画せずに通しで動かす)
// 写真は、docs/demo-photos/ に置いた自分の写真を使う(Git には入れない)。
import { chromium, devices } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";

const BASE = process.env.DEMO_BASE_URL ?? "http://localhost:3000";
const MODE = process.env.DEMO_MODE ?? "record";
const OUT = process.env.DEMO_OUT ?? path.resolve("test-results/demo-video");
const PHOTOS = path.resolve("../docs/demo-photos");
const photo = (name) => path.join(PHOTOS, name);

const nickname = MODE === "record" ? "みか" : "ならし";
const email = MODE === "record" ? "mika-demo@example.com" : "warmup-demo@example.com";
const beat = (page, ms = 900) => page.waitForTimeout(ms);

async function scrollDown(page, total, steps = 8) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, total / steps);
    await page.waitForTimeout(110);
  }
}

const browser = await chromium.launch({ args: ["--lang=ja-JP"] });
fs.rmSync(OUT, { recursive: true, force: true });
const context = await browser.newContext({
  ...devices["iPhone 13"],
  locale: "ja-JP",
  ...(MODE === "record" ? { recordVideo: { dir: OUT, size: devices["iPhone 13"].viewport } } : {}),
});
const page = await context.newPage();
page.setDefaultTimeout(20000);

// 1. トップ(未ログイン): ほかの人の投稿が見える
await page.goto(BASE + "/");
await page.getByRole("heading", { name: "タイムライン" }).waitFor();
await beat(page, 1800);
await scrollDown(page, 700);
await beat(page, 1200);

// 2. 新規登録
await page.getByRole("link", { name: "新規登録" }).click();
await page.getByLabel("ニックネーム").waitFor();
await beat(page, 800);
await scrollDown(page, 420, 5);
await page.getByLabel("ニックネーム").pressSequentially(nickname, { delay: 110 });
await page.getByLabel("メールアドレス").pressSequentially(email, { delay: 45 });
await page.getByLabel("パスワード").pressSequentially("tabi2026go", { delay: 70 });
await beat(page, 600);
await page.getByRole("button", { name: "新規登録する" }).click();
await page.getByRole("button", { name: `${nickname}さんのメニュー` }).waitFor();
await beat(page, 1200);

// 3. いいね → 詳細 → コメント
const castle = page.getByRole("article").filter({ hasText: "天守閣が見えた" });
await castle.scrollIntoViewIfNeeded();
await beat(page, 900);
await castle.getByRole("button", { name: "いいねする" }).click();
await castle.getByRole("button", { name: "いいねを取り消す" }).waitFor();
await beat(page, 1200);
await castle.getByRole("link", { name: /くわしく見る/ }).click();
const comment = page.getByLabel("コメントを書く");
await comment.waitFor();
await beat(page, 1200);
await comment.scrollIntoViewIfNeeded();
await comment.pressSequentially("とても素敵ですね。冬の熊本城、私も行ってみたいです!", { delay: 70 });
await beat(page, 500);
await page.getByRole("button", { name: "コメントする" }).click();
await page.getByText("冬の熊本城、私も行ってみたいです!").waitFor();
await beat(page, 1800);

// 4. 自分の投稿(写真つき)
await page.goto(BASE + "/posts/new");
await page.getByLabel("開始日").waitFor();
await beat(page, 800);
await page.getByLabel("開始日").fill("2026-12-01");
await page.getByLabel("終了日").fill("2026-12-02");
await beat(page, 500);
await page.getByLabel("地方").selectOption({ label: "中部" });
await page.getByLabel("都道府県").selectOption({ label: "静岡県" });
await beat(page, 500);
await page.getByLabel("行った場所").pressSequentially("新幹線の窓から見た富士山", { delay: 90 });
await page.getByLabel("おすすめポイント").pressSequentially("雲のあいだから、雪をかぶった富士山が見えました。冬の澄んだ空気の日は、車窓の景色もおすすめです。", { delay: 45 });
await page.locator('input[type="file"]').setInputFiles(photo("Mtfuji.jpeg"));
await page.getByRole("img", { name: "選んだ写真 1" }).waitFor();
await page.getByRole("img", { name: "選んだ写真 1" }).scrollIntoViewIfNeeded();
await beat(page, 1400);
await page.getByRole("button", { name: "投稿する" }).click();
await page.waitForURL(/\/posts\/[0-9a-f-]{36}$/);
await page.getByRole("heading", { name: "新幹線の窓から見た富士山" }).waitFor();
await beat(page, 2200);

// 5. さがす
await page.getByRole("link", { name: "さがす" }).click();
await page.getByLabel("キーワード").waitFor();
await beat(page, 700);
await page.getByLabel("キーワード").pressSequentially("熊本", { delay: 150 });
await page.getByRole("button", { name: "検索する" }).click();
await page.getByRole("heading", { name: "熊本城" }).waitFor();
await beat(page, 1400);
await scrollDown(page, 640);
await beat(page, 1200);

// 6. ゆうこさんのプロフィール → フォロー
await page.getByRole("link", { name: "ゆうこ" }).first().click();
await page.getByRole("button", { name: "ゆうこさんをフォローする" }).waitFor();
await beat(page, 1500);
await page.getByRole("button", { name: "ゆうこさんをフォローする" }).click();
await page.getByRole("button", { name: "ゆうこさんのフォローをやめる" }).waitFor();
await beat(page, 1500);

// 7. 「フォロー中」のタイムライン
await page.getByRole("link", { name: "TripCard トップページへ" }).click();
await page.getByRole("tab", { name: "フォロー中" }).waitFor();
await beat(page, 600);
await page.getByRole("tab", { name: "フォロー中" }).click();
await page.getByText("熊本城").first().waitFor();
await beat(page, 2000);
await scrollDown(page, 600);
await beat(page, 800);

// 8. アイコン画像とプロフィールの変更
await page.getByRole("button", { name: `${nickname}さんのメニュー` }).click();
await beat(page, 700);
await page.getByRole("menuitem", { name: "プロフィールを編集" }).click();
await page.getByText("アイコン画像").first().waitFor();
await beat(page, 900);
await page.locator('input[type="file"]').setInputFiles(photo("Unknown.jpeg"));
await page.getByRole("img", { name: "選んだアイコン画像" }).waitFor();
await beat(page, 1400);
await page.getByLabel("自己紹介").pressSequentially("お城と街歩きが好きです", { delay: 90 });
await beat(page, 600);
await page.getByRole("button", { name: "保存する" }).click();
await page.getByRole("link", { name: "プロフィールを編集" }).waitFor();
await beat(page, 3000);

await context.close(); // 録画ファイルは、閉じたときに保存される
await browser.close();
if (MODE === "record") {
  const file = fs.readdirSync(OUT).find((f) => f.endsWith(".webm"));
  console.log("録画:", path.join(OUT, file));
} else {
  console.log("通しの動作確認(録画なし): 完了");
}
