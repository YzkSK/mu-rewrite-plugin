import { expect, test } from "bun:test";
import type { RegCourse, RegistrationPage } from "@/muscat/api/types";
import { diffCourses, draftCodes, readdedOf } from "./registrationChanges";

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

test("登録済みの授業を消して入れ直しても、追加にも削除にも出さない", () => {
  const first = [c("A", "registered")];
  const now = [c("A", "selected")];
  expect(diffCourses(first, now)).toEqual({ added: [], removed: [] });
  expect(readdedOf(first, now)).toEqual([c("A", "selected")]);
});

test("draftCodes: 追加(selected・pending)と削除(removing)の授業コードをコード順で返す", () => {
  const slots = [{ day: 0, period: 1, addRef: "", courses: [c("B", "selected"), c("A", "pending"), c("D", "removing"), c("C", "registered")] }];
  expect(draftCodes({ slots, irregular: [] } as unknown as RegistrationPage)).toEqual({ added: ["A", "B"], removed: ["D"] });
});
