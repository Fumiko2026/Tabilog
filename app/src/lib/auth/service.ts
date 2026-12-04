import type { Prisma } from "@/generated/prisma/client";
import { log } from "@/lib/logger";
import { getPrisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "./password";
import {
  createAccessToken,
  createRefreshToken,
  hashToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "./tokens";
import type { LoginInput, RegisterInput } from "./validation";

export type AuthErrorCode = "EMAIL_TAKEN" | "NICKNAME_TAKEN" | "INVALID_CREDENTIALS" | "INVALID_TOKEN";

/** 認証で起きる、想定内のエラー。code でAPI側がステータスを決める */
export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

/** 画面に返してよいユーザー情報(メールやパスワードのハッシュは含めない) */
export type PublicUser = {
  id: string;
  nickname: string;
  bio: string | null;
  avatarKey: string | null;
};

export type Tokens = {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
};

const publicUserSelect = { id: true, nickname: true, bio: true, avatarKey: true } as const;

type Db = Prisma.TransactionClient;

/** アクセストークンとリフレッシュトークンを作り、リフレッシュトークンのハッシュをDBに保存する */
async function issueTokens(db: Db, userId: string, now: Date): Promise<Tokens> {
  const accessToken = await createAccessToken(userId, now);
  const refresh = await createRefreshToken(userId, now);
  await db.refreshToken.create({
    data: { userId, tokenHash: hashToken(refresh.token), expiresAt: refresh.expiresAt },
  });
  return { accessToken, refreshToken: refresh.token, refreshTokenExpiresAt: refresh.expiresAt };
}

/** 新規登録。成功したら、そのままログイン状態(トークン発行)にする */
export async function registerUser(
  input: RegisterInput,
  now: Date = new Date(),
): Promise<{ user: PublicUser; tokens: Tokens }> {
  const db = getPrisma();

  await assertNotTaken(input);
  const passwordHash = await hashPassword(input.password);

  try {
    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: input.email, passwordHash, nickname: input.nickname },
        select: publicUserSelect,
      });
      return { user, tokens: await issueTokens(tx, user.id, now) };
    });
    log.info("auth.registered", { userId: result.user.id });
    return result;
  } catch (error) {
    // 同時に登録されて、重複の確認をすり抜けた場合も、同じエラーにする
    await assertNotTaken(input);
    throw error;
  }
}

async function assertNotTaken(input: Pick<RegisterInput, "email" | "nickname">): Promise<void> {
  const existing = await getPrisma().user.findFirst({
    where: { OR: [{ email: input.email }, { nickname: input.nickname }] },
    select: { email: true },
  });
  if (!existing) {
    return;
  }
  if (existing.email === input.email) {
    throw new AuthError("EMAIL_TAKEN", "このメールアドレスは、すでに登録されています");
  }
  throw new AuthError("NICKNAME_TAKEN", "このニックネームは、すでに使われています");
}

// ユーザーが存在しない場合も、パスワードの照合と同じ時間をかけるための、ダミーのハッシュ。
// 応答時間の違いから、メールアドレスの登録有無を推測されないようにする
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword("dummy-password-for-timing-equalization");
  return dummyHash;
}

/** ログイン。メールが違う場合も、パスワードが違う場合も、同じエラーにする */
export async function loginUser(
  input: LoginInput,
  now: Date = new Date(),
): Promise<{ user: PublicUser; tokens: Tokens }> {
  const db = getPrisma();
  const found = await db.user.findUnique({
    where: { email: input.email },
    select: { ...publicUserSelect, passwordHash: true },
  });

  const matches = await verifyPassword(found?.passwordHash ?? (await getDummyHash()), input.password);
  if (!found || !matches) {
    // 誰が失敗したか(メール)は、ログに残さない。件数と時刻・リクエストIDだけで、攻撃の兆候を見る
    log.warn("auth.login_failed");
    throw new AuthError("INVALID_CREDENTIALS", "メールアドレスまたはパスワードが違います");
  }

  const { passwordHash: _unused, ...user } = found;
  void _unused;
  const tokens = await db.$transaction((tx) => issueTokens(tx, user.id, now));
  log.info("auth.login_succeeded", { userId: user.id });
  return { user, tokens };
}

/** リフレッシュに失敗したとき。理由(reason)は、ログだけに残す。画面には、どの理由でも同じメッセージを返す */
const invalidToken = (reason: string) => {
  log.warn("auth.refresh_rejected", { reason });
  return new AuthError("INVALID_TOKEN", "ログインの有効期限が切れました。もう一度ログインしてください");
};

/**
 * リフレッシュトークンで、新しいトークンを発行する(ローテーション)。
 * 使い終わったトークンは無効にする。無効にしたトークンが再び使われたら、盗まれた可能性が
 * 高いので、そのユーザーの全トークンを無効にする。
 */
export async function refreshSession(
  refreshToken: string,
  now: Date = new Date(),
): Promise<{ tokens: Tokens }> {
  const db = getPrisma();

  const claims = await verifyRefreshToken(refreshToken, now);
  if (!claims) {
    throw invalidToken("bad_signature_or_expired");
  }

  const row = await db.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
  if (!row || row.userId !== claims.userId) {
    throw invalidToken("unknown_token");
  }

  if (row.revokedAt) {
    // 使用済みトークンの再利用
    await db.refreshToken.updateMany({
      where: { userId: row.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    // 盗まれた可能性があるので、重要なイベントとして残す
    log.warn("auth.token_reuse_detected", { userId: row.userId });
    throw invalidToken("reused");
  }
  if (row.expiresAt <= now) {
    throw invalidToken("expired");
  }

  return db.$transaction(async (tx) => {
    // 「まだ無効でない場合だけ」無効にする。同時に2回更新されても、片方だけが成功する
    const revoked = await tx.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: now },
    });
    if (revoked.count !== 1) {
      throw invalidToken("concurrent_refresh");
    }
    return { tokens: await issueTokens(tx, row.userId, now) };
  });
}

/** ログアウト。トークンが無効・ログアウト済みでも、エラーにはしない */
export async function logoutSession(refreshToken: string, now: Date = new Date()): Promise<void> {
  if (!refreshToken) {
    return;
  }
  await getPrisma().refreshToken.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data: { revokedAt: now },
  });
}

/** アクセストークンから、ログイン中のユーザーを取得する。無効・削除済みなら null */
export async function getCurrentUser(accessToken: string, now: Date = new Date()): Promise<PublicUser | null> {
  const claims = await verifyAccessToken(accessToken, now);
  if (!claims) {
    return null;
  }
  return getPrisma().user.findUnique({ where: { id: claims.userId }, select: publicUserSelect });
}
