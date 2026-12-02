import { expect, test } from "bun:test";
import type { RegCourse, RegSlot, RegStatus } from "@/muscat/api/types";
import { mergeSlots } from "./mergeSlots";

const course = (name: string, status: RegStatus = "registered"): RegCourse => ({ name, teacher: "", room: "", code: `code-${name}`, credits: "2.0", signs: [], status, syllabusRef: "", removeRef: "" });
const slot = (day: number, period: number, ...courses: RegCourse[]): RegSlot => ({ day, period, courses, addRef: "" });

test("火 1・2 限の同じ授業は 1 ブロック", () => {
  const a = course("A");
  expect(mergeSlots([slot(1, 2, a), slot(1, 1, a)])).toEqual([{ day: 1, start: 1, end: 2, course: a }]);
});

test("状態が違えばまとめない", () => {
  expect(mergeSlots([slot(1, 1, course("A")), slot(1, 2, { ...course("A"), status: "selected" })])).toHaveLength(2);
});

test("同じコマの 2 件は 2 ブロック", () => {
  expect(mergeSlots([slot(0, 1, course("A"), course("B")), slot(0, 2, course("A"), course("B"))]).map((b) => [b.course.name, b.start, b.end])).toEqual([
    ["A", 1, 2],
    ["B", 1, 2],
  ]);
});

test("曜日が違う、時限が離れているものはまとめない", () => {
  const a = course("A");
  expect(mergeSlots([slot(0, 1, a), slot(1, 2, a), slot(1, 4, a)])).toHaveLength(3);
});
