# Tabilog(仮称)DB設計

- 版: 第1版(ドラフト)
- 前提: [要件定義書](requirements.md)、[画面遷移図](screen-flow.md)、[技術スタック](tech-stack.md)
- DB: PostgreSQL(ORMはPrisma。実装時にこの設計をPrismaのスキーマに書き写す)

## 1. ER図(テーブルのつながり)

線の見方: `||--o{` は「1つに対して、複数」。たとえば、1人のユーザーが複数の投稿を持つ。

```mermaid
erDiagram
    users ||--o{ posts : "投稿する"
    users ||--o{ refresh_tokens : "持つ"
    users ||--o{ likes : "いいねする"
    users ||--o{ comments : "コメントする"
    users ||--o{ follows : "フォローする(follower)"
    users ||--o{ follows : "フォローされる(followee)"
    posts ||--o{ post_media : "写真・動画を持つ"
    posts ||--o{ likes : "いいねされる"
    posts ||--o{ comments : "コメントされる"
    regions ||--o{ prefectures : "含む"
    prefectures ||--o{ posts : "行った先"

    users {
        uuid id PK
        string email UK
        string password_hash
        string nickname UK
        string bio
        string avatar_key
        timestamp created_at
        timestamp updated_at
    }
    refresh_tokens {
        uuid id PK
        uuid user_id FK
        string token_hash UK
        timestamp expires_at
        timestamp revoked_at
        timestamp created_at
    }
    regions {
        int id PK
        string name
    }
    prefectures {
        int id PK
        string name
        int region_id FK
    }
    posts {
        uuid id PK
        uuid user_id FK
        date start_date
        date end_date
        string place_name
        int prefecture_id FK
        string body
        timestamp created_at
        timestamp updated_at
    }
    post_media {
        uuid id PK
        uuid post_id FK
        string kind
        string storage_key
        int sort_order
        timestamp created_at
    }
    likes {
        uuid user_id PK
        uuid post_id PK
        timestamp created_at
    }
    comments {
        uuid id PK
        uuid post_id FK
        uuid user_id FK
        string body
        timestamp created_at
    }
    follows {
        uuid follower_id PK
        uuid followee_id PK
        timestamp created_at
    }
```

## 2. テーブル定義

PK=主キー(行を一意に決める列)、FK=外部キー(他のテーブルの行を指す列)、UK=重複不可。

### users(ユーザー)
| 列 | 型 | 制約 | 説明 |
|---|---|---|---|
| id | UUID | PK | 推測されにくい番号。URLに出る |
| email | 文字列 | UK、必須 | 小文字にそろえて保存 |
| password_hash | 文字列 | 必須 | ハッシュ化したパスワード(平文は保存しない) |
| nickname | 文字列(2〜20字) | UK、必須 | アカウント検索・表示に使う |
| bio | 文字列(30字まで) | 任意 | 自己紹介 |
| avatar_key | 文字列 | 任意 | アイコン画像の保存場所(S3のキー)。未設定なら共通の初期画像を表示 |
| created_at / updated_at | 日時 | 必須 | 作成・更新日時 |

### refresh_tokens(リフレッシュトークン)
| 列 | 型 | 制約 | 説明 |
|---|---|---|---|
| id | UUID | PK | |
| user_id | UUID | FK(users) | 持ち主 |
| token_hash | 文字列 | UK、必須 | トークンそのものではなく、ハッシュを保存 |
| expires_at | 日時 | 必須 | 有効期限(発行から7日) |
| revoked_at | 日時 | 任意 | 無効化した日時。ログアウト時や、新しいトークンへ交換したときに記録 |
| created_at | 日時 | 必須 | |

トークンを使うたびに新しいものへ交換し、古いものは `revoked_at` を記録する(ローテーション)。無効化済みのトークンが使われたら、盗まれた可能性があるので、そのユーザーの全トークンを無効化する。

### regions(地方)/ prefectures(都道府県)
あらかじめ入れておく固定データ(マスターデータ)。

| テーブル | 列 | 説明 |
|---|---|---|
| regions | id、name | 北海道、東北、関東、中部、関西、中国、四国、九州・沖縄(スケッチの「関西」に合わせた区分) |
| prefectures | id(1〜47)、name、region_id | 47都道府県。どの地方に属するかを持つ |

### posts(投稿)
| 列 | 型 | 制約 | 説明 |
|---|---|---|---|
| id | UUID | PK | |
| user_id | UUID | FK(users)、必須 | 投稿者 |
| start_date / end_date | 日付 | 必須 | 旅行期間。終了日は開始日以降(日帰りは同日) |
| place_name | 文字列(100字まで) | 必須 | 行った所(自由入力) |
| prefecture_id | 整数 | FK(prefectures)、必須 | 都道府県(地方はここから決まる) |
| body | 文字列(100字まで) | 必須 | おすすめポイント |
| created_at / updated_at | 日時 | 必須 | |

### post_media(写真・動画)
| 列 | 型 | 制約 | 説明 |
|---|---|---|---|
| id | UUID | PK | |
| post_id | UUID | FK(posts)、必須 | |
| kind | 文字列 | 必須 | `photo` または `video`(動画はCould) |
| storage_key | 文字列 | 必須 | S3の保存場所(URLではなくキーを保存) |
| sort_order | 整数 | 必須 | 表示順(0〜3)。同じ投稿内で重複不可 |
| created_at | 日時 | 必須 | |

写真は4枚まで、動画は1本まで、という制限は、サーバー側のプログラムで確認する。

### likes(いいね)
| 列 | 型 | 制約 | 説明 |
|---|---|---|---|
| user_id、post_id | UUID | 複合PK、FK | 同じ人が同じ投稿に2回いいねできない |
| created_at | 日時 | 必須 | |

### comments(コメント)
| 列 | 型 | 制約 | 説明 |
|---|---|---|---|
| id | UUID | PK | |
| post_id | UUID | FK(posts)、必須 | |
| user_id | UUID | FK(users)、必須 | |
| body | 文字列(200字まで) | 必須 | |
| created_at | 日時 | 必須 | |

### follows(フォロー)
| 列 | 型 | 制約 | 説明 |
|---|---|---|---|
| follower_id | UUID | 複合PK、FK(users) | フォローする人 |
| followee_id | UUID | 複合PK、FK(users) | フォローされる人 |
| created_at | 日時 | 必須 | |

自分自身はフォローできない(`follower_id` と `followee_id` が同じ行は登録不可)。

## 3. 削除時のルール

| 削除するもの | いっしょに消えるもの |
|---|---|
| 投稿 | その投稿の写真・動画の情報、いいね、コメント |
| ユーザー | その人の投稿、いいね、コメント、フォロー、トークン |

投稿を削除したら、S3の写真・動画のファイルも削除する(DBの行だけ消すと、ファイルが残って容量を使う)。ユーザー削除機能は今回のスコープ外だが、データのつながりは壊れないように設計しておく。

## 4. 検索・表示の設計

| 機能 | 方法 |
|---|---|
| タイムライン(全体) | `posts` を `created_at` の新しい順に取得 |
| フォロー中タイムライン | `follows` で自分がフォローしている人の投稿だけ取得 |
| 続きの読み込み | 「最後に見た投稿の作成日時」より古いものを一定件数取得(ページ番号より、新規投稿でずれにくい) |
| 地方・都道府県の絞り込み | `prefecture_id` で絞る。地方は、地方に属する都道府県の投稿を取得 |
| キーワード検索 | `place_name` と `body` を部分一致で検索 |
| ユーザー検索 | `nickname` を部分一致で検索 |
| いいね数・コメント数 | 表示のたびに数える。件数が少ないうちは、この方法で十分 |

### 速くするための索引(インデックス)
| テーブル | 列 | 目的 |
|---|---|---|
| posts | created_at(新しい順) | タイムライン |
| posts | user_id、created_at | プロフィールの投稿一覧 |
| posts | prefecture_id | 絞り込み検索 |
| comments | post_id、created_at | 投稿詳細のコメント一覧 |
| follows | followee_id | フォロワー数・一覧 |
| refresh_tokens | user_id | ユーザーの全トークンを無効化するとき |

主キーや重複不可の列には、索引が自動で付く。部分一致検索を速くする仕組み(pg_trgm)は、遅くなったら検討する(Could)。

## 5. 決めたこと・あとで決めること

| 項目 | 内容 |
|---|---|
| 決定 | IDはUUIDにする(URLから投稿数やユーザー数を推測されにくい) |
| 決定 | ニックネームは重複不可(アカウント検索で見分けやすい) |
| 決定 | 写真・動画はURLではなく、S3のキーを保存する |
| 決定 | 削除は完全削除(ゴミ箱のような「削除済み」の印は付けない) |
| 要確認 | 地方の区分(8区分)でよいか。「関西」の呼び方(近畿)も含めて |
| 要確認 | コメントの上限200字でよいか |
| あとで | メールアドレスの確認メール、パスワード再設定は、今回のスコープ外 |
