"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { PostCard } from "@/components/PostCard";
import { UserCard } from "@/components/UserCard";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { loadPosts, loadRegions, searchUsers, type PostView, type Region, type UserSummary } from "@/lib/client/posts";

type Tab = "posts" | "users";
type Criteria = { tab: Tab; q: string; region: string; prefecture: string };
type PostsData = { key: string; posts: PostView[]; nextCursor: string | null; failed: boolean };
type UsersData = { key: string; users: UserSummary[]; failed: boolean };

/** 検索の条件を、アドレス(URL)の ?q=... に入れる。戻るボタンや、アドレスの共有でも、同じ結果が出る */
function toQueryString(criteria: Criteria): string {
  const query = new URLSearchParams();
  if (criteria.tab === "users") query.set("tab", "users");
  if (criteria.q) query.set("q", criteria.q);
  if (criteria.tab === "posts") {
    if (criteria.region) query.set("region", criteria.region);
    if (criteria.prefecture) query.set("prefecture", criteria.prefecture);
  }
  return query.toString();
}

export function SearchView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  // 今の検索条件(アドレスから読む)
  const applied: Criteria = {
    tab: params.get("tab") === "users" ? "users" : "posts",
    q: (params.get("q") ?? "").trim(),
    region: params.get("region") ?? "",
    prefecture: params.get("prefecture") ?? "",
  };
  const key = JSON.stringify(applied);

  // フォームの入力中の値(「検索」を押すまで、アドレスには反映しない)
  const [q, setQ] = useState(applied.q);
  const [region, setRegion] = useState(applied.region);
  const [prefecture, setPrefecture] = useState(applied.prefecture);
  const [regions, setRegions] = useState<Region[] | null>(null);
  const [postsData, setPostsData] = useState<PostsData | null>(null);
  const [usersData, setUsersData] = useState<UsersData | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadRegions()
      .then((list) => !cancelled && setRegions(list))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // 投稿は、キーワード・地方・都道府県のどれかがあれば検索する。ユーザーは、キーワードが必要
  const hasCriteria =
    applied.tab === "users" ? applied.q !== "" : applied.q !== "" || applied.region !== "" || applied.prefecture !== "";

  useEffect(() => {
    if (!hasCriteria) return;
    let cancelled = false;
    if (applied.tab === "posts") {
      loadPosts({
        q: applied.q,
        region: applied.region,
        prefecture: applied.prefecture,
        // 地方だけ選んだときは地方で、都道府県も選んだときは都道府県で絞る
        ...(applied.prefecture ? { region: "" } : {}),
      })
        .then((page) => !cancelled && setPostsData({ key, ...page, failed: false }))
        .catch(() => !cancelled && setPostsData({ key, posts: [], nextCursor: null, failed: true }));
    } else {
      searchUsers(applied.q)
        .then((users) => !cancelled && setUsersData({ key, users, failed: false }))
        .catch(() => !cancelled && setUsersData({ key, users: [], failed: true }));
    }
    return () => {
      cancelled = true;
    };
    // applied の中身は key にまとまっている
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hasCriteria]);

  function go(next: Criteria) {
    setMoreError(false);
    const queryString = toQueryString(next);
    router.push(queryString ? `${pathname}?${queryString}` : pathname);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    go({ tab: applied.tab, q: q.trim(), region, prefecture });
  }

  function switchTab(tab: Tab) {
    if (tab === applied.tab) return;
    go({ tab, q: q.trim(), region, prefecture });
  }

  async function loadMore() {
    if (!postsData?.nextCursor || loadingMore) return;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await loadPosts({
        q: applied.q,
        region: applied.prefecture ? "" : applied.region,
        prefecture: applied.prefecture,
        cursor: postsData.nextCursor,
      });
      setPostsData((current) =>
        current && current.key === key
          ? { ...current, posts: [...current.posts, ...page.posts], nextCursor: page.nextCursor }
          : current,
      );
    } catch {
      setMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const prefectures = regions?.find((item) => String(item.id) === region)?.prefectures ?? [];
  const loading = hasCriteria && (applied.tab === "posts" ? postsData?.key !== key : usersData?.key !== key);

  return (
    <div>
      <form onSubmit={handleSubmit} role="search" className="space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-soft">
        <TextField
          label="キーワード"
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder={applied.tab === "posts" ? "場所やおすすめの言葉(例: 温泉)" : "ニックネーム"}
          hint={applied.tab === "posts" ? "行った場所とおすすめポイントから探します" : undefined}
          autoComplete="off"
        />
        {applied.tab === "posts" && (
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="地方"
              value={region}
              disabled={!regions}
              onChange={(event) => {
                setRegion(event.target.value);
                setPrefecture(""); // 地方を変えたら、都道府県は選び直す
              }}
            >
              <option value="">指定なし</option>
              {regions?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="都道府県"
              value={prefecture}
              disabled={!region}
              onChange={(event) => setPrefecture(event.target.value)}
            >
              <option value="">{region ? "指定なし" : "先に地方を選択"}</option>
              {prefectures.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </SelectField>
          </div>
        )}
        <Button type="submit" className="w-full">
          検索する
        </Button>
      </form>

      <div role="tablist" aria-label="検索の対象" className="my-6 flex rounded-full border border-line bg-surface p-1 shadow-sm">
        {(
          [
            ["posts", "投稿"],
            ["users", "ユーザー"],
          ] as const
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`search-tab-${tab}`}
            aria-selected={applied.tab === tab}
            aria-controls="search-panel"
            onClick={() => switchTab(tab)}
            className={
              "min-h-11 flex-1 rounded-full text-sm font-medium transition-colors " +
              (applied.tab === tab ? "bg-brand-600 text-white shadow-sm" : "text-brand-700 hover:bg-brand-50")
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div id="search-panel" role="tabpanel" aria-labelledby={`search-tab-${applied.tab}`} aria-busy={loading} aria-live="polite">
        {!hasCriteria && (
          <p className="py-10 text-center leading-8 text-muted">
            {applied.tab === "posts"
              ? "キーワードや、地方・都道府県を指定して、旅の思い出を探しましょう。"
              : "ニックネームを入力して、旅の仲間を探しましょう。"}
          </p>
        )}

        {loading && (
          <p role="status" className="py-12 text-center text-muted">
            探しています…
          </p>
        )}

        {hasCriteria && !loading && applied.tab === "posts" && postsData && (
          <PostResults data={postsData} loadingMore={loadingMore} moreError={moreError} onMore={loadMore} />
        )}

        {hasCriteria && !loading && applied.tab === "users" && usersData && <UserResults data={usersData} />}
      </div>
    </div>
  );
}

function PostResults({
  data,
  loadingMore,
  moreError,
  onMore,
}: {
  data: PostsData;
  loadingMore: boolean;
  moreError: boolean;
  onMore: () => void;
}) {
  if (data.failed) return <Alert>検索できませんでした。時間をおいて、もう一度お試しください。</Alert>;
  if (data.posts.length === 0) return <NoResult text="条件に合う投稿は見つかりませんでした。キーワードや場所を変えてみてください。" />;
  return (
    <>
      <ul className="space-y-6">
        {data.posts.map((post) => (
          <li key={post.id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
      <div className="mt-8 text-center">
        {data.nextCursor ? (
          <>
            {moreError && <p role="alert" className="mb-3 text-sm text-danger-600">続きを読み込めませんでした。</p>}
            <Button variant="secondary" onClick={onMore} disabled={loadingMore}>
              {loadingMore ? "読み込んでいます…" : "もっと見る"}
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted">ここまでです</p>
        )}
      </div>
    </>
  );
}

function UserResults({ data }: { data: UsersData }) {
  if (data.failed) return <Alert>検索できませんでした。時間をおいて、もう一度お試しください。</Alert>;
  if (data.users.length === 0) return <NoResult text="一致するユーザーは見つかりませんでした。" />;
  return (
    <ul className="space-y-3">
      {data.users.map((user) => (
        <li key={user.id}>
          <UserCard user={user} />
        </li>
      ))}
    </ul>
  );
}

function NoResult({ text }: { text: string }) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-8 text-center shadow-soft">
      <p className="font-serif text-lg font-semibold text-ink">見つかりませんでした</p>
      <p className="mt-3 text-sm leading-7 text-muted">{text}</p>
    </div>
  );
}
