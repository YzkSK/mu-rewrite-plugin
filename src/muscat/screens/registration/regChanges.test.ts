import { expect, test } from "bun:test";
import type { RegCourse } from "@/muscat/api/types";
import { diffCourses } from "./regChanges";

const c = (name: string, status: RegCourse["status"]): RegCourse => ({ name, teacher: "", room: "", code: name, credits: "", signs: [], status, syllabusRef: "", removeRef: "" });

test("追加は今 selected の授業、削除は最初にあって今無い授業", () => {
  const first = [c("A", "registered"), c("B", "registered")];
  const now = [c("A", "registered"), c("C", "selected")];
  expect(diffCourses(first, now)).toEqual({ added: [c("C", "selected")], removed: [c("B", "registered")] });
});

test("最初の読みが無ければ追加だけ", () => {
  expect(diffCourses(null, [c("C", "selected")])).toEqual({ added: [c("C", "selected")], removed: [] });
});

test("最初から追加予定だった授業が消えても削除には出さない", () => {
  expect(diffCourses([c("C", "selected")], []).removed).toEqual([]);
});

test("保存した下書き: pending は追加、removing は削除(最初の読みと同じでも出す)", () => {
  const now = [c("A", "removing"), c("B", "pending")];
  expect(diffCourses(now, now)).toEqual({ added: [c("B", "pending")], removed: [c("A", "removing")] });
});
