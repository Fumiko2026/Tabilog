import { describe, expect, it } from "vitest";
import { charCount, formatPeriod } from "@/lib/format";

describe("旅行期間の表示", () => {
  it("日帰りは、1日だけ表示する", () => {
    expect(formatPeriod("2026-11-01", "2026-11-01")).toBe("2026年11月1日");
  });

  it("同じ月は、終わりを日だけにする", () => {
    expect(formatPeriod("2026-11-01", "2026-11-03")).toBe("2026年11月1日〜3日");
  });

  it("月をまたぐときは、終わりを月日にする", () => {
    expect(formatPeriod("2026-10-30", "2026-11-02")).toBe("2026年10月30日〜11月2日");
  });

  it("年をまたぐときは、終わりにも年を付ける", () => {
    expect(formatPeriod("2026-12-30", "2027-01-02")).toBe("2026年12月30日〜2027年1月2日");
  });
});

describe("文字数", () => {
  it("絵文字や、結合文字を、見た目どおり1文字と数える(サーバーの検証と同じ数え方)", () => {
    expect(charCount("あいう")).toBe(3);
    expect(charCount("🌸🌸")).toBe(2);
  });
});
