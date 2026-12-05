"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonStyles } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextAreaField } from "@/components/ui/TextAreaField";
import { TextField } from "@/components/ui/TextField";
import { charCount } from "@/lib/format";
import { ALLOWED_TYPES } from "@/lib/client/image";
import {
  ApiError,
  loadRegions,
  savePost,
  uploadPhoto,
  type PostView,
  type Region,
} from "@/lib/client/posts";

const MAX_PHOTOS = 4;
const MAX_ORIGINAL_BYTES = 30 * 1024 * 1024; // 選んだ元の写真の上限(アップロード前に小さくするので、5MBより大きくてよい)

// 画面に出している写真。key があるものは、アップロード済み(編集で、もとから付いている写真を含む)
type Photo = { id: string; url: string; key?: string; file?: File };
type FieldErrors = Partial<Record<"startDate" | "endDate" | "placeName" | "prefectureId" | "body" | "photoKeys", string>>;

/** 投稿の作成と編集で共通の入力フォーム。post を渡すと編集になる */
export function PostForm({ post }: { post?: PostView }) {
  const router = useRouter();
  const [regions, setRegions] = useState<Region[] | null>(null);
  const [regionsError, setRegionsError] = useState(false);
  const [startDate, setStartDate] = useState(post?.startDate ?? "");
  const [endDate, setEndDate] = useState(post?.endDate ?? "");
  const [regionId, setRegionId] = useState(post ? String(post.prefecture.regionId) : "");
  const [prefectureId, setPrefectureId] = useState(post ? String(post.prefecture.id) : "");
  const [placeName, setPlaceName] = useState(post?.placeName ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [photos, setPhotos] = useState<Photo[]>(
    post?.media.map((item) => ({ id: item.id, url: item.url, key: item.storageKey })) ?? [],
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "saving">("idle");
  const previewUrls = useRef(new Set<string>());

  useEffect(() => {
    let cancelled = false;
    loadRegions()
      .then((list) => !cancelled && setRegions(list))
      .catch(() => !cancelled && setRegionsError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // 画面を離れるとき、プレビュー用に作った一時的なURLを解放する
  useEffect(() => {
    const urls = previewUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const submitting = status !== "idle";
  const prefectures = regions?.find((region) => String(region.id) === regionId)?.prefectures ?? [];

  function handleStartDate(value: string) {
    setStartDate(value);
    if (!endDate || endDate < value) setEndDate(value); // 終了日は、開始日以降にそろえる
  }

  function handlePhotos(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = ""; // 同じ写真を、続けて選べるようにする
    setPhotoNotice(null);

    const valid = chosen.filter((file) => ALLOWED_TYPES.includes(file.type) && file.size <= MAX_ORIGINAL_BYTES);
    const messages: string[] = [];
    if (valid.length < chosen.length) {
      messages.push("jpeg・png・webp で、30MB以下の写真だけ追加できます。");
    }
    const room = MAX_PHOTOS - photos.length;
    if (valid.length > room) {
      messages.push(`写真は${MAX_PHOTOS}枚までです。`);
    }
    if (messages.length > 0) setPhotoNotice(messages.join(""));

    const added = valid.slice(0, Math.max(0, room)).map((file) => {
      const url = URL.createObjectURL(file);
      previewUrls.current.add(url);
      return { id: url, url, file };
    });
    setPhotos((current) => [...current, ...added]);
  }

  function removePhoto(id: string) {
    setPhotoNotice(null);
    setPhotos((current) => current.filter((photo) => photo.id !== id));
    if (previewUrls.current.delete(id)) URL.revokeObjectURL(id);
  }

  function validate(): FieldErrors {
    const found: FieldErrors = {};
    if (!startDate) found.startDate = "開始日を入力してください";
    if (!endDate) found.endDate = "終了日を入力してください";
    else if (startDate && endDate < startDate) found.endDate = "終了日は開始日以降にしてください";
    if (!prefectureId) found.prefectureId = "都道府県を選んでください";
    if (placeName.trim().length === 0) found.placeName = "行った場所を入力してください";
    else if (charCount(placeName.trim()) > 100) found.placeName = "行った場所は100字以内で入力してください";
    if (body.trim().length === 0) found.body = "おすすめポイントを入力してください";
    else if (charCount(body.trim()) > 100) found.body = "おすすめポイントは100字以内で入力してください";
    return found;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      // ① 新しい写真を、S3へ直接アップロードする。成功した分は、キーを覚えておく(やり直しで、二重にアップロードしない)
      setStatus("uploading");
      const uploaded = await Promise.all(
        photos.map(async (photo) => (photo.key ? photo : { ...photo, key: await uploadPhoto(photo.file as File) })),
      );
      setPhotos(uploaded);

      // ② 投稿を保存する
      setStatus("saving");
      const saved = await savePost(
        {
          startDate,
          endDate,
          placeName: placeName.trim(),
          prefectureId: Number(prefectureId),
          body: body.trim(),
          photoKeys: uploaded.map((photo) => photo.key as string),
        },
        post?.id,
      );
      router.push(`/posts/${saved.id}`);
      router.refresh();
    } catch (error) {
      setStatus("idle");
      if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
        setErrors(error.fields as FieldErrors);
        setFormError("入力内容を確認してください");
      } else {
        setFormError(error instanceof Error ? error.message : "うまくいきませんでした。もう一度お試しください");
      }
    }
  }

  const submitLabel = status === "uploading" ? "写真をアップロードしています…" : status === "saving" ? "保存しています…" : post ? "変更を保存する" : "投稿する";

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && <Alert>{formError}</Alert>}

      <fieldset>
        <legend className="mb-1.5 text-base font-medium text-ink">旅行の期間</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="開始日"
            type="date"
            value={startDate}
            onChange={(event) => handleStartDate(event.target.value)}
            error={errors.startDate}
            required
          />
          <TextField
            label="終了日"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => setEndDate(event.target.value)}
            error={errors.endDate}
            hint="日帰りは同じ日"
            required
          />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-base font-medium text-ink">場所</legend>
        {regionsError && <Alert>地方・都道府県の一覧を読み込めませんでした。ページを再読み込みしてください</Alert>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="地方"
            value={regionId}
            placeholder="選んでください"
            disabled={!regions}
            onChange={(event) => {
              setRegionId(event.target.value);
              setPrefectureId(""); // 地方を変えたら、都道府県は選び直す
            }}
          >
            {regions?.map((region) => (
              <option key={region.id} value={region.id}>
                {region.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="都道府県"
            value={prefectureId}
            placeholder={regionId ? "選んでください" : "先に地方を選択"}
            disabled={!regionId}
            error={errors.prefectureId}
            onChange={(event) => setPrefectureId(event.target.value)}
          >
            {prefectures.map((prefecture) => (
              <option key={prefecture.id} value={prefecture.id}>
                {prefecture.name}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField
          className="mt-4"
          label="行った場所"
          value={placeName}
          onChange={(event) => setPlaceName(event.target.value)}
          error={errors.placeName}
          hint="例: 嵐山の竹林、○○温泉 など(100字まで)"
          autoComplete="off"
          required
        />
      </fieldset>

      <TextAreaField
        label="おすすめポイント"
        value={body}
        maxChars={100}
        onChange={(event) => setBody(event.target.value)}
        error={errors.body}
        hint="どこがよかったか、行く人へのひとことを書いてみましょう"
        required
      />

      <fieldset>
        <legend className="mb-1.5 text-base font-medium text-ink">
          写真 <span className="font-normal text-muted">(最大{MAX_PHOTOS}枚)</span>
        </legend>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((photo, index) => (
            <li key={photo.id} className="relative aspect-square overflow-hidden rounded-2xl bg-brand-50">
              {/* eslint-disable-next-line @next/next/no-img-element -- 端末内のプレビューや期限つきURLなので、画像変換は使わない */}
              <img src={photo.url} alt={`選んだ写真 ${index + 1}`} className="size-full object-cover" />
              <button
                type="button"
                onClick={() => removePhoto(photo.id)}
                disabled={submitting}
                aria-label={`写真 ${index + 1} を外す`}
                className="absolute right-1.5 top-1.5 flex size-9 items-center justify-center rounded-full bg-ink/70 text-lg leading-none text-white hover:bg-ink disabled:opacity-60"
              >
                <span aria-hidden>×</span>
              </button>
            </li>
          ))}
          {photos.length < MAX_PHOTOS && (
            <li>
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/60 text-sm text-brand-700 hover:bg-brand-50 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-600">
                <span aria-hidden className="text-2xl leading-none">
                  ＋
                </span>
                写真を追加
                <input
                  type="file"
                  accept={ALLOWED_TYPES.join(",")}
                  multiple
                  disabled={submitting}
                  onChange={handlePhotos}
                  className="sr-only"
                />
              </label>
            </li>
          )}
        </ul>
        {photoNotice && (
          <p role="status" className="mt-2 text-[15px] leading-6 text-danger-600">
            {photoNotice}
          </p>
        )}
        {errors.photoKeys && (
          <p role="alert" className="mt-2 text-[15px] leading-6 text-danger-600">
            {errors.photoKeys}
          </p>
        )}
        <p className="mt-2 text-[15px] leading-6 text-muted">スマホの写真は、アップロード前に自動で小さくします。</p>
      </fieldset>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href={post ? `/posts/${post.id}` : "/"} className={buttonStyles("secondary")}>
          キャンセル
        </Link>
        <Button type="submit" disabled={submitting || !regions} aria-busy={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
