import { z } from "zod";

const charLength = (value: string) => [...value].length;

/** コメントの入力(前後の空白は除く。1〜100字。絵文字は1文字と数える) */
export const commentInputSchema = z.object({
  body: z
    .string()
    .trim()
    .refine((value) => charLength(value) >= 1, "コメントを入力してください")
    .refine((value) => charLength(value) <= 100, "コメントは100字以内で入力してください"),
});

/** コメント一覧の条件 */
export const commentListQuerySchema = z.object({
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CommentListQuery = z.infer<typeof commentListQuerySchema>;
