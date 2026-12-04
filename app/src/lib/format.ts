/** "2026-11-01" を、年・月・日の数字に分ける */
function parts(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

/**
 * 旅行期間を、読みやすい日本語にする。
 * 日帰り: 2026年11月1日 / 同じ月: 2026年11月1日〜3日 / 同じ年: 2026年11月1日〜12月3日 / 年をまたぐ: 年も表示
 */
export function formatPeriod(startDate: string, endDate: string): string {
  const start = parts(startDate);
  const end = parts(endDate);
  const first = `${start.year}年${start.month}月${start.day}日`;
  if (startDate === endDate) {
    return first;
  }
  if (start.year !== end.year) {
    return `${first}〜${end.year}年${end.month}月${end.day}日`;
  }
  if (start.month !== end.month) {
    return `${first}〜${end.month}月${end.day}日`;
  }
  return `${first}〜${end.day}日`;
}

/** 「見た目の文字数」(絵文字を1文字と数える) */
export function charCount(value: string): number {
  return [...value].length;
}
