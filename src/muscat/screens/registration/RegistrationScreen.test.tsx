import { afterEach, expect, setSystemTime, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import type { MuscatClient } from "@/muscat/api/client";
import type { RegCourse, RegSlot, RegStatus, RegistrationPage, SyllabusDetail } from "@/muscat/api/types";
import { fakeClient } from "../fakeClient";
import type { LiveState } from "../useLiveScreen";
import { coursePlace } from "./RegChangesList";
import { forgetFirstCourses, RegistrationScreen } from "./RegistrationScreen";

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
  setSystemTime(new Date("2026-12-01T09:00:00")); // スマホ一覧は今日の曜日を開くので火曜にする
  const html = render(page());
  setSystemTime();
  expect(html).toContain("教員 A · オンライン");
  expect(html).not.toContain("オンライン · 2.0 単位"); // 単位は「今回の変更」にだけ出す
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
  expect(html).not.toContain("元の画面で開く");
});

test("学期と単位", () => {
  const html = render(page());
  for (const s of ["2026年度 4学期", "16.0", "20.0"]) expect(html).toContain(s);
});

test("読めない段階は汎用画面", () => {
  const html = render(page({ stage: "unknown" }));
  expect(html).not.toContain("不定期科目");
  expect(html).toContain("読み込んでいます");
});

// ---- 操作 ----
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// シート・小窓は body の直下に出るので、前のテストの分を残さない
// 最初の授業の一覧は画面の外に持つので、テストごとに捨てる
afterEach(() => {
  document.body.innerHTML = "";
  forgetFirstCourses();
});

const withRefs = (over: Partial<RegistrationPage["refs"]> = {}) => ({ next: "", finalCheck: "#final", reset: "#reset", toJudge: "#judge", back: "#back", submit: "#submit", ...over });
const operable = (over: Partial<RegistrationPage> = {}) =>
  page({
    slots: [
      { day: 0, period: 1, courses: [], addRef: "#add-empty" },
      { day: 1, period: 1, courses: [course("登録済科目", "registered", { removeRef: "#rm", syllabusRef: "#syl" })], addRef: "#add-full" },
      { day: 2, period: 1, courses: [course("エラー科目", "error")], addRef: "" },
    ],
    refs: withRefs(),
    message: "履修制限の科目です",
    ...over,
  });

async function mount(p: RegistrationPage, reg: Partial<MuscatClient["registration"]> = {}, over: Partial<MuscatClient> = {}) {
  const base = fakeClient().registration;
  const client = fakeClient({ registration: { ...base, read: async () => p, ...reg }, ...over });
  const el = document.createElement("div");
  document.body.append(el);
  await act(async () => createRoot(el).render(<RegistrationScreen client={client} initial={{ status: "ready", page: p }} />));
  // 引き出し・小窓は body の直下に出ることがあるので、document 全体から探す
  const buttons = (text: string) => [...document.querySelectorAll("button")].filter((b) => b.textContent?.includes(text) || b.getAttribute("aria-label") === text);
  const click = async (text: string, nth = 0) => act(async () => void buttons(text)[nth]!.click());
  return { el, buttons, click, unmount: () => el.remove() };
}

test("空きコマを押すと openAdd、候補をチェックして「確定」で choose(状態の map)", async () => {
  const calls: unknown[] = [];
  const list = [
    { name: "候補甲", teacher: "", room: "", code: "k", credits: "2.0", checked: true, status: "registered" as const, boxRef: "#box1" },
    { name: "候補乙", teacher: "", room: "", code: "o", credits: "2.0", checked: false, status: "registered" as const, boxRef: "#box2" },
  ];
  const m = await mount(operable(), {
    openAdd: async (target) => (calls.push(["open", target]), { title: "月曜1限", list }),
    choose: async (title, map) => void calls.push(["choose", title, map]),
  });
  await m.click("月曜 1限に授業を追加");
  expect(calls).toEqual([["open", { day: 0, period: 1 }]]);
  expect(document.body.textContent).toContain("候補乙");
  await m.click("確定");
  expect(calls[1]).toEqual(["choose", "月曜1限", { k: true, o: false }]);
  m.unmount();
});

test("追加のシートで、変更不可(鍵)の候補はチェックを変えられない", async () => {
  const list = [
    { name: "鍵の授業", teacher: "", room: "", code: "l", credits: "2.0", checked: false, status: "locked" as const, boxRef: "#lock" },
    { name: "ふつうの授業", teacher: "", room: "", code: "n", credits: "2.0", checked: false, status: "registered" as const, boxRef: "#norm" },
  ];
  const m = await mount(operable(), { openAdd: async () => ({ title: "", list }) });
  await m.click("月曜 1限に授業を追加");
  const box = (name: string) => document.querySelector(`[role="checkbox"][aria-label="${name}"]`);
  expect(box("鍵の授業")?.hasAttribute("data-disabled")).toBe(true);
  expect(box("ふつうの授業")?.hasAttribute("data-disabled")).toBe(false);
  m.unmount();
});

test("授業のあるコマも addRef があれば追加できる(コマで頼む)", async () => {
  const calls: unknown[] = [];
  const m = await mount(operable(), { openAdd: async (target) => (calls.push(target), { title: "", list: [] }) });
  await m.click("火曜 1限に授業を追加");
  expect(calls).toEqual([{ day: 1, period: 1 }]);
  m.unmount();
});

test("カードを押すと引き出し。error なら赤枠で message", async () => {
  const m = await mount(operable());
  await m.click("エラー科目");
  expect(document.body.textContent).toContain("履修制限の科目です");
  expect(document.querySelector('[role="alert"]')?.className).toContain("border-error");
  m.unmount();
});

test("削除は確認の小窓を挟み、OK で remove、キャンセルで呼ばない", async () => {
  const removed: string[] = [];
  const m = await mount(operable(), { remove: async (course) => void removed.push(course.code) });
  await m.click("登録済科目");
  await m.click("この授業を削除する");
  expect(removed).toEqual([]);
  expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain("人数制限の科目は削除すると戻せません");
  await m.click("キャンセル");
  expect(removed).toEqual([]);
  await m.click("この授業を削除する");
  await m.click("削除する"); // 確認の間は引き出しを隠すので、小窓の「削除する」だけが残る
  expect(removed).toEqual(["code-登録済科目"]);
  m.unmount();
});

test("シラバスを見る: syllabusRef で詳細を読んで引き出しの中に出し、戻るで引き出しに戻る", async () => {
  const asked: string[] = [];
  const detail = { code: "0010010101", title: "情報リテラシー", rows: [{ kind: "field", label: "担当教員", values: ["石上 和敬"] }], noteOn: false, printRef: "", closeRef: "" } as unknown as SyllabusDetail;
  const m = await mount(operable(), { syllabus: async (ref) => (asked.push(ref), detail) });
  await m.click("登録済科目");
  await m.click("シラバスを見る");
  expect(asked).toEqual(["#syl"]);
  expect(document.body.textContent).toContain("石上 和敬");
  expect(m.buttons("この授業を削除する")).toHaveLength(0);
  await m.click("授業に戻る");
  expect(m.buttons("この授業を削除する")).toHaveLength(1);
  m.unmount();
});

test("busy の間はボタンがすべて disabled", () => {
  const html = renderToString(<RegistrationScreen client={fakeClient()} initial={{ status: "ready", page: operable(), busy: true }} />);
  const buttons = html.match(/<button[^>]*>/g) ?? [];
  expect(buttons.length).toBeGreaterThan(5);
  for (const b of buttons) if (!b.includes('role="tab"')) expect(b).toMatch(/ disabled/);
});

test("select: 変更をすべて取り消す(確認つき)と最終確認へ(変更件数つき)", async () => {
  const calls: string[] = [];
  const m = await mount(operable({ slots: [{ day: 0, period: 1, courses: [course("追加科目", "selected")], addRef: "" }] }), {
    reset: async () => void calls.push("reset"),
    toFinalCheck: async () => void calls.push("final"),
  });
  expect(m.el.textContent).toContain("今回の変更");
  expect(m.el.textContent).toContain("月 1限 · 2.0 単位");
  expect(coursePlace([page({ slots: [slot(3, 2, course("A", "selected")), slot(0, 1, course("A", "selected"))] })], course("A", "selected"))).toBe("月 1限、木 2限");
  expect(m.el.textContent).toContain("最終確認へ(変更 1 件)");
  await m.click("変更をすべて取り消す");
  expect(calls).toEqual([]);
  await m.click("取り消す", 1);
  await m.click("最終確認へ");
  expect(calls).toEqual(["reset", "final"]);
  m.unmount();
});

test("最終確認へ・提出には、画面が見せた変更内容(授業コード)を渡す", async () => {
  const calls: unknown[] = [];
  const slots = [{ day: 0, period: 1, courses: [course("追加科目", "selected"), course("消す科目", "removing")], addRef: "" }];
  const m = await mount(operable({ slots }), { toFinalCheck: async (d) => void calls.push(d) });
  await m.click("最終確認へ");
  const judge = await mount(operable({ stage: "judge", slots }), { submit: async (noMail, d) => void calls.push([noMail, d]) });
  await judge.click("提出する");
  await judge.click("提出する", 1);
  const draft = { added: ["code-追加科目"], removed: ["code-消す科目"] };
  expect(calls).toEqual([draft, [false, draft]]);
  m.unmount();
  judge.unmount();
});

test("状態を読めない授業があれば、注意を出して追加・最終確認を押せなくする", async () => {
  const m = await mount(operable({ slots: [{ day: 0, period: 1, courses: [course("謎の科目", "unknown")], addRef: "#add" }] }));
  expect(m.el.textContent).toContain("状態を読み取れない授業があるため、操作を止めました");
  expect(m.buttons("最終確認へ")[0]!.hasAttribute("disabled")).toBe(true);
  expect(m.buttons("月曜 1限に授業を追加")[0]!.hasAttribute("disabled")).toBe(true);
  m.unmount();
});

test("変更が無ければ「今回の変更」を出さない", () => {
  expect(render(page({ slots: [slot(0, 1, course("登録済科目", "registered"))] }))).not.toContain("今回の変更");
});

test("confirm: 結果の文・今回の変更・戻る・見込判定へ", async () => {
  const calls: string[] = [];
  const p = operable({ stage: "confirm", message: "見込判定へ進んでください", slots: [{ day: 0, period: 1, courses: [course("追加科目", "selected")], addRef: "" }] });
  const m = await mount(p, { toJudge: async () => void calls.push("judge"), back: async () => void calls.push("back") });
  for (const s of ["見込判定へ進んでください", "今回の変更", "追加科目"]) expect(m.el.textContent).toContain(s);
  expect(m.el.querySelector('[aria-current="step"]')?.textContent).toContain("確認");
  await m.click("見込判定へ");
  await m.click("授業の選択へ戻る");
  expect(calls).toEqual(["judge", "back"]);
  m.unmount();
});

test("judge: 見込判定とメール配信のチェック。提出は確認の小窓のあとで submit(noMail)", async () => {
  const calls: boolean[] = [];
  const p = operable({ stage: "judge", message: "提出ボタンをクリックしてください", judge: { title: "【進級見込判定結果】", result: "進級見込みです" } });
  const m = await mount(p, { submit: async (noMail) => void calls.push(noMail) });
  for (const s of ["【進級見込判定結果】", "進級見込みです", "確認メールを配信しない"]) expect(m.el.textContent).toContain(s);
  await act(async () => void (m.el.querySelector('[role="checkbox"], input[type="checkbox"]') as HTMLElement).click());
  await m.click("提出する");
  expect(calls).toEqual([]);
  expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain("提出すると申請されます");
  await m.click("提出する", 1);
  expect(calls).toEqual([true]);
  m.unmount();
});

test("done: 学生時間割表で確認する / 続けて変更する", async () => {
  const calls: string[] = [];
  const m = await mount(operable({ stage: "done", message: "履修登録が完了しました" }), { back: async () => void calls.push("back") }, { navigate: async (l) => void calls.push(l) });
  expect(m.el.textContent).toContain("履修登録が完了しました");
  await m.click("学生時間割表で確認する");
  await m.click("続けて変更する");
  expect(calls).toEqual(["学生時間割表", "back"]);
  m.unmount();
});
