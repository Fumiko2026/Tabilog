import { hash, verify } from "@node-rs/argon2";

/**
 * パスワードをハッシュ化する。結果は、そのままDBに保存できる文字列。
 * アルゴリズムはargon2id(OWASP推奨)。ソルト(ランダムな値)が自動で入るので、
 * 同じパスワードでも、毎回違う結果になる。
 */
export function hashPassword(plain: string): Promise<string> {
  return hash(plain);
}

/**
 * パスワードを、保存してあるハッシュと照合する。
 * ハッシュが壊れていても、エラーにはせず、false(不一致)を返す。
 */
export async function verifyPassword(storedHash: string, plain: string): Promise<boolean> {
  try {
    return await verify(storedHash, plain);
  } catch {
    return false;
  }
}
