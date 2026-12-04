// 写真をアップロードする前に、画面側で小さくする。
// スマホの写真は大きい(5MBを超えることがある)ので、長辺2048px・JPEGに変換して、容量を減らす。
// 向き(EXIF)も、ここで正しい向きにそろう(createImageBitmap が自動で直す)

const MAX_SIDE = 2048;
const QUALITY = 0.85;

export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function prepareImage(file: File): Promise<Blob> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("jpeg・png・webp の写真を選んでください");
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.fillStyle = "#ffffff"; // 透明なpngを、黒でなく白の背景にする
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    if (blob) return blob;
  } catch {
    // 変換できなかったときは、元のファイルをそのまま使う(サーバー側で、サイズと形式を確認する)
  }
  return file;
}
