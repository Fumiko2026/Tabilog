import { z } from "zod";

// API設計書「入力の制限」のルール。サーバー側で、必ずここを通してから処理する

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

// ニックネームの長さは「見た目の文字数」で数える(絵文字などを2文字と数えない)
export const nicknameSchema = z
  .string()
  .trim()
  .refine((value) => {
    const length = [...value].length;
    return length >= 2 && length <= 20;
  }, "ニックネームは2〜20字で入力してください");

const newPassword = z
  .string()
  .min(8, "パスワードは8文字以上で入力してください")
  .max(72, "パスワードは72文字以内で入力してください")
  .regex(/[A-Za-z]/, "パスワードには英字を含めてください")
  .regex(/[0-9]/, "パスワードには数字を含めてください");

export const registerSchema = z.object({ email, password: newPassword, nickname: nicknameSchema });

// ログインでは、パスワードの強さは確認しない(昔の弱い設定でも、入れるように)。
// ただし、極端に長い入力は、ハッシュ計算の負荷になるので拒否する
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(200),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
