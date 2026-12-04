import { z } from "zod";
import { nicknameSchema } from "@/lib/auth/validation";
import { charCount } from "@/lib/format";

// 自己紹介は30字まで(見た目の文字数)。空にしたら、未設定(null)にする
const bio = z
  .string()
  .trim()
  .refine((value) => charCount(value) <= 30, "自己紹介は30字以内で入力してください")
  .transform((value) => (value === "" ? null : value))
  .nullable();

/** プロフィールの変更。渡した項目だけを変える(それ以外の項目は、無視する) */
export const profileSchema = z.object({
  nickname: nicknameSchema.optional(),
  bio: bio.optional(),
  // アイコン画像(アップロード済みのキー)。null で、初期のアイコンに戻す
  avatarKey: z.string().max(300).nullable().optional(),
});
