import { expect, test } from "@playwright/test";

// 主要な流れ: 登録 → ログアウト → ログイン → 投稿 → タイムライン → いいね → コメント
test("登録して、投稿し、タイムラインで見て、いいね・コメントができる", async ({ page }) => {
  const suffix = Date.now().toString(36);
  const email = `e2e-${suffix}@example.com`;
  const password = "tabi2026go";
  const nickname = `e2e${suffix}`.slice(0, 20);
  const place = `嵐山の竹林 ${suffix}`;

  // 登録(そのままログイン状態になる)
  await page.goto("/register");
  await page.getByLabel("ニックネーム").fill(nickname);
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード").fill(password);
  await page.getByRole("button", { name: "新規登録する" }).click();
  const menu = page.getByRole("button", { name: `${nickname}さんのメニュー` });
  await expect(menu).toBeVisible();

  // ログアウトして、ログインし直す
  await menu.click();
  await page.getByRole("menuitem", { name: "ログアウト" }).click();
  await expect(page.getByRole("link", { name: "ログイン" })).toBeVisible();
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード").fill(password);
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
  await expect(page.getByRole("button", { name: `${nickname}さんのメニュー` })).toBeVisible();

  // 投稿する(写真なし)
  await page.goto("/posts/new");
  await page.getByLabel("開始日").fill("2026-11-01");
  await page.getByLabel("終了日").fill("2026-11-02");
  await page.getByLabel("地方").selectOption({ label: "関西" });
  await page.getByLabel("都道府県").selectOption({ label: "京都府" });
  await page.getByLabel("行った場所").fill(place);
  await page.getByLabel("おすすめポイント").fill("朝の竹林がとても静かでした");
  await page.getByRole("button", { name: "投稿する" }).click();
  await expect(page).toHaveURL(/\/posts\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: place })).toBeVisible();

  // タイムラインに出る。いいねできる(押すと、取り消しボタンに変わる)
  await page.goto("/");
  const card = page.getByRole("article").filter({ hasText: place });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "いいねする" }).click();
  await expect(card.getByRole("button", { name: "いいねを取り消す" })).toBeVisible();

  // 詳細ページで、コメントできる。再読み込みしても、いいねとコメントは残る
  await card.getByRole("link", { name: /くわしく見る/ }).click();
  await page.getByLabel("コメントを書く").fill("また行きたいです");
  await page.getByRole("button", { name: "コメントする" }).click();
  await expect(page.getByText("また行きたいです")).toBeVisible();
  await page.reload();
  await expect(page.getByText("また行きたいです")).toBeVisible();
  await expect(page.getByRole("button", { name: "いいねを取り消す" })).toBeVisible();
});

test("ログインしていないと、投稿画面からログイン画面に移動する", async ({ page }) => {
  await page.goto("/posts/new");
  await expect(page).toHaveURL(/\/(session|login)/);
});

test("セキュリティヘッダーが付き、CSPに違反する読み込みが起きない", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Refused to/i.test(message.text())) violations.push(message.text());
  });

  const response = await page.goto("/");
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["strict-transport-security"]).toBeTruthy();
  expect(headers["x-powered-by"]).toBeUndefined();

  // 画面が正しく動く(スクリプトが実行されて、ヘッダーのログイン状態が確認できる)
  await expect(page.getByRole("link", { name: "新規登録" })).toBeVisible();
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "おかえりなさい" })).toBeVisible();
  expect(violations).toEqual([]);
});

test("スマホの狭い画面(360px)でも、未ログインのヘッダーのボタンが折り返さず、横にはみ出さない", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  for (const name of ["ログイン", "新規登録"]) {
    // 文字が何行に分かれているか(折り返すと、2行以上になる)
    const lines = await page
      .getByRole("banner")
      .getByRole("link", { name, exact: true })
      .evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getClientRects().length;
      });
    expect(lines, `${name} が1行に収まっている`).toBe(1);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("存在しないアドレスでは、404の案内画面が出て、トップへ戻れる", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "ページが見つかりませんでした" })).toBeVisible();
  await page.getByRole("link", { name: "タイムラインへ戻る" }).click();
  await expect(page.getByRole("heading", { name: "タイムライン" })).toBeVisible();
});
