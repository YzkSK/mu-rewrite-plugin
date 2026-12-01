import { expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import type { RegCourse, RegSlot, RegStatus, RegistrationPage } from "@/muscat/api/types";
import { fakeClient } from "../fakeClient";
import type { LiveState } from "../useLiveScreen";
import { RegistrationScreen } from "./RegistrationScreen";

const course = (name: string, status: RegStatus, over: Partial<RegCourse> = {}): RegCourse => ({
  name, teacher: "教員 A", room: "オンライン", code: `code-${name}`, credits: "2.0", signs: [], status, syllabusRef: "", removeRef: "", ...over,
});
const slot = (day: number, period: number, ...courses: RegCourse[]): RegSlot => ({ day, period, courses, addRef: "" });

const page = (over: Partial<RegistrationPage> = {}): RegistrationPage => ({
  stage: "select", term: "2026年度 4学期", termCredits: "16.0", totalCredits: "20.0", message: "",
  notice: [],
  slots: [
    slot(1, 1, course("登録済科目", "registered")),
    slot(1, 2, course("登録済科目", "registered")),
    slot(0, 4, course("変更不可科目", "locked")),
    slot(2, 1, course("追加科目", "selected")),
    slot(3, 1, course("エラー科目", "error")),
    slot(4, 1, course("謎の科目", "unknown")),
    slot(4, 2, course("同じコマ1", "registered"), course("同じコマ2", "registered")),
  ],
  irregular: [course("不定期の科目", "registered", { teacher: "教員 B", room: "集中" })],
  irregularAddRef: "", judge: null, noMailRef: "",
  refs: { next: "", finalCheck: "", reset: "", toJudge: "", back: "", submit: "" },
  ...over,
});
const render = (p: RegistrationPage) => renderToString(<RegistrationScreen client={fakeClient()} initial={{ status: "ready", page: p } satisfies LiveState<RegistrationPage>} />);

test("札: 追加・エラー・?、鍵は aria-label、登録済は札なし", () => {
  const html = render(page());
  for (const s of [">追加<", ">エラー<", ">?<", 'aria-label="変更不可"']) expect(html).toContain(s);
  // 札が出るのは表(PC・スマホ)とカードの数だけ。登録済の札は無い
  expect(html).not.toContain(">登録済科目<span");
});

test("カードは科目名と「教員 · 教室」だけ。続きのコマは PC の表で 1 枚", () => {
  const html = render(page());
  expect(html).toContain("教員 A · オンライン");
  expect(html).not.toContain("2.0 単位");
  // 表の 1 枚 + スマホ一覧の 1 枚(火曜の 1・2 限)
  expect(html.match(/>登録済科目</g)).toHaveLength(2);
});

test("同じコマの授業は両方出す", () => {
  const html = render(page());
  expect(html).toContain("同じコマ1");
  expect(html).toContain("同じコマ2");
});

test("凡例は表の上、不定期科目は表の下", () => {
  const html = render(page());
  expect(html.indexOf("提出すると追加")).toBeLessThan(html.indexOf("登録済科目"));
  expect(html.indexOf("不定期科目")).toBeGreaterThan(html.indexOf("登録済科目"));
  expect(html).toContain("不定期の科目");
  expect(html).toContain("追加・削除・申請は、いまは「元の画面で開く」から行ってください");
});

test("学期と単位", () => {
  const html = render(page());
  for (const s of ["2026年度 4学期", "16.0", "20.0"]) expect(html).toContain(s);
});

test("授業の選択でない段階・読めない段階は汎用画面", () => {
  for (const stage of ["unknown", "confirm", "judge", "done"] as const) {
    const html = render(page({ stage }));
    expect(html).not.toContain("不定期科目");
    expect(html).toContain("読み込んでいます");
  }
});
