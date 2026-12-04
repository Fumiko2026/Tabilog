import { z } from "zod";

// API設計書「入力の制限」のルール。文字数は「見た目の文字数」で数える(絵文字を2文字と数えない)

const charLength = (value: string) => [...value].length;

/** "2026-11-01" の形式で、実在する日付だけを通す(2026-02-30 などは拒否) */
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日付の形式が正しくありません")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, "存在しない日付です");

const text = (label: string, max: number) =>
  z
    .string()
    .trim()
    .refine((value) => charLength(value) >= 1, `${label}を入力してください`)
    .refine((value) => charLength(value) <= max, `${label}は${max}字以内で入力してください`);

export const postInputSchema = z
  .object({
    startDate: dateString,
    endDate: dateString,
    placeName: text("行った所", 100),
    prefectureId: z.number().int("都道府県を選んでください").min(1).max(47),
    body: text("おすすめポイント", 100),
    // 写真(アップロード済みのキー)。4枚まで。省略すると、編集では「変更しない」になる
    photoKeys: z.array(z.string().max(300)).max(4, "写真は4枚までです").optional(),
  })
  .refine((value) => value.endDate >= value.startDate, {
    message: "終了日は開始日以降にしてください",
    path: ["endDate"],
  });

/** 投稿一覧の検索条件(URLのクエリ文字列から読む) */
export const listQuerySchema = z.object({
  feed: z.enum(["all", "following"]).default("all"),
  region: z.coerce.number().int().min(1).max(8).optional(),
  prefecture: z.coerce.number().int().min(1).max(47).optional(),
  q: z
    .string()
    .trim()
    .max(50, "キーワードは50字以内で入力してください")
    .transform((value) => value || undefined)
    .optional(),
  userId: z.uuid().optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type PostInputRaw = z.input<typeof postInputSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
