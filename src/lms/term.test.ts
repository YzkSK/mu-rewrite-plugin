import { expect, test } from "bun:test";
import { termFor } from "./term";

test("termFor: 出席確認が無ければ月から、あればその学期(授業が終わっていたら次)", () => {
  const now = new Date(2026, 10, 25); // 11/25(月からだと 3 学期)
  expect(termFor(undefined, new Date(2026, 5, 1))).toBe(2);
  expect(termFor({ termKey: "2026|03", dates: ["10/01", "12/10"] }, now)).toBe(3);
  expect(termFor({ termKey: "2026|03", dates: ["10/01", "11/20"] }, now)).toBe(4);
  expect(termFor({ termKey: "壊れた値", dates: [] }, now)).toBe(3); // 学期が読めなければ月から
});
