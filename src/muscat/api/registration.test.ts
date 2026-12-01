import { expect, test } from "bun:test";
import type { Core } from "./core";
import type { DriveStep } from "./driver/drive";
import { resolveRef } from "./driver/locator";
import { refOf } from "./parse/liveFields";
import { back, cancelAdd, chooseCandidates, next, openAdd, readCourseSyllabus, removeCourse, resetRegistration, submitRegistration, toFinalCheck, toJudge } from "./registration";
import { parseRegCandidates, parseRegistration } from "./parse/registration";
import type { RegCourse } from "./types";

const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

/**
 * 渡された Document を live にして、drive に来た手順を取り出す。
 * after があれば、最初の drive のあとはページごと after に差し替わる(押したあとの読み直しを試す)
 */
const setup = (html: string, after?: string) => {
  const doc = parse(html);
  let current = doc;
  const steps: DriveStep[][] = [];
  const drive = async (s: DriveStep[]) => {
    steps.push(s);
    if (after !== undefined) current = parse(after);
    return "done";
  };
  const core = { runLive: (op: Parameters<Core["runLive"]>[0]) => op({ get doc() { return current; }, drive } as never) } as unknown as Core;
  return { doc, core, steps };
};
const refs = (steps: DriveStep[][], doc: Document) => steps.flat().map((s) => resolveRef(doc, s.ref)?.id || resolveRef(doc, s.ref)?.className);
const labels = (steps: DriveStep[][], doc: Document) => steps.flat().map((s) => resolveRef(doc, s.ref)?.textContent);

const NONE = { added: [], removed: [] };
const STAGE_CHANGED = "画面の段階が変わっています";

// 元のページの断片。授業カードは parse/registration.test.ts と同じ作り
const card = (cls: string, name: string, code: string) =>
  `<div class="${cls}"><div class="fontB">${name}</div><div>教員A</div><div><span>R</span><span>／</span><span>オンライン</span></div><div>${code}</div><div class="taniSu">2.0単位</div><button type="button"><span>削除</span></button></div>`;
const table = (cards: string[]) =>
  `<table class="classTable"><tbody><tr><td class="colJigen">1</td><td class="colYobi"><div class="addBtnArea"><button type="button" class="btnAdd">追加</button></div><div class="jugyo-info">${cards.join("")}</div></td></tr></tbody></table>`;
const pageOf = (sentence: string, body = "") => `<form id="funcForm"><p>${sentence}</p>${body}</form>`;

const FINAL = `<button type="button" id="funcForm:ToFinalCheck">最終確認へ</button><button type="button" id="funcForm:j_id_5f">操作リセットする</button>`;
const selectPage = (cards: string[] = [], buttons = FINAL) => pageOf("履修する授業を選択してください", table(cards) + buttons);
const confirmPage = (cards: string[] = [], judge = `<button type="button" id="funcForm:ToMkmHantei">見込判定へ</button>`) =>
  pageOf("見込判定へ進んでください", table(cards) + judge + `<button type="button" id="back">授業の選択へ戻る</button>`);
const noMailBox = (active: boolean) =>
  `<div><div class="ui-chkbox"><div id="nomail" class="ui-chkbox-box${active ? " ui-state-active" : ""}"></div></div><label>確認メールを配信しない</label></div>`;
const judgePage = (box: string, cards: string[] = []) =>
  pageOf("提出ボタンをクリックしてください", table(cards) + box + `<button type="button" id="funcForm:submit">提出</button>`);
const DONE = pageOf("履修登録が完了しました");

const normal = card("jugyo-normal", "解析学", "0000000001");
const added = card("jugyo-select", "追加科目", "0000000002");
const unknown = card("jugyo-mystery", "謎の科目", "0000000009");
const course = (name: string, code: string): RegCourse => ({ name, teacher: "", room: "", code, credits: "", signs: [], status: "registered", syllabusRef: "", removeRef: "stale" });

test("submit(true): チェックが外れていれば枠を押してから提出、入っていれば提出だけ", async () => {
  const off = setup(judgePage(noMailBox(false)), DONE);
  await submitRegistration(off.core, true, NONE);
  expect(refs(off.steps, off.doc)).toEqual(["nomail", "funcForm:submit"]);
  const on = setup(judgePage(noMailBox(true)), DONE);
  await submitRegistration(on.core, true, NONE);
  expect(refs(on.steps, on.doc)).toEqual(["funcForm:submit"]);
  const same = setup(judgePage(noMailBox(false)), DONE);
  await submitRegistration(same.core, false, NONE);
  expect(refs(same.steps, same.doc)).toEqual(["funcForm:submit"]);
});

test("submit: 変更があるのに元のページに授業が載っていなければ、突き合わせられないので提出しない", async () => {
  const s = setup(judgePage(noMailBox(false)), DONE);
  await expect(submitRegistration(s.core, false, { added: ["0000000002"], removed: [] })).rejects.toThrow("提出を止めました");
  expect(s.steps).toEqual([]);
});

test("部品が無ければ ParseError で何も送らない", async () => {
  const noSubmit = setup(pageOf("提出ボタンをクリックしてください"));
  await expect(submitRegistration(noSubmit.core, false, NONE)).rejects.toThrow("提出");
  const noBox = setup(judgePage(""));
  await expect(submitRegistration(noBox.core, true, NONE)).rejects.toThrow("確認メール");
  const noFinal = setup(selectPage([], ""));
  await expect(toFinalCheck(noFinal.core, NONE)).rejects.toThrow("最終確認");
  expect([noSubmit.steps, noBox.steps, noFinal.steps]).toEqual([[], [], []]);
});

test("ボタンの文字が違えば何も押さない", async () => {
  const s = setup(selectPage([], `<button type="button" id="funcForm:ToFinalCheck">別のボタン</button>`));
  await expect(toFinalCheck(s.core, NONE)).rejects.toThrow("押そうとしたボタンが「最終確認へ」ではありませんでした");
  const j = setup(judgePage(noMailBox(false)).replace(">提出<", ">取消<"));
  await expect(submitRegistration(j.core, false, NONE)).rejects.toThrow("「提出」ではありません");
  expect([s.steps, j.steps]).toEqual([[], []]);
});

test("段階が違えば何も押さない", async () => {
  const s = setup(selectPage([normal]));
  for (const op of [() => next(s.core), () => toJudge(s.core), () => back(s.core), () => submitRegistration(s.core, false, NONE)]) await expect(op()).rejects.toThrow(STAGE_CHANGED);
  const c = setup(confirmPage());
  for (const op of [() => resetRegistration(c.core), () => toFinalCheck(c.core, NONE), () => removeCourse(c.core, course("解析学", "0000000001")), () => openAdd(c.core, "irregular")]) await expect(op()).rejects.toThrow(STAGE_CHANGED);
  expect([s.steps, c.steps]).toEqual([[], []]);
});

test("状態を読めない授業があれば、追加・削除・最終確認・見込判定・提出は止まる", async () => {
  const s = setup(selectPage([normal, unknown]));
  for (const op of [() => openAdd(s.core, { day: 0, period: 1 }), () => removeCourse(s.core, course("解析学", "0000000001")), () => toFinalCheck(s.core, NONE)]) await expect(op()).rejects.toThrow("状態を読み取れない授業があるため");
  const c = setup(confirmPage([unknown]));
  await expect(toJudge(c.core)).rejects.toThrow("状態を読み取れない授業があるため");
  const j = setup(judgePage(noMailBox(false), [unknown]));
  await expect(submitRegistration(j.core, false, NONE)).rejects.toThrow("状態を読み取れない授業があるため");
  expect([s.steps, c.steps, j.steps]).toEqual([[], [], []]);
});

/** 最終確認へを押したら、確認の段階の新しいページに差し替わる(runLive ごとに今のページを渡す) */
const finalCheckCore = (first: string, confirm: string) => {
  const pressed: string[] = [];
  let doc = parse(first);
  const core = { runLive: (op: Parameters<Core["runLive"]>[0]) => op({ doc, drive: async (steps: DriveStep[]) => {
    pressed.push(...steps.map((st) => resolveRef(doc, st.ref)!.id));
    doc = parse(confirm);
    return "done";
  } } as never) } as unknown as Core;
  return { core, pressed };
};

test("toFinalCheck: 確認へ進んで「見込判定へ」があれば続けて押す。無ければ確認で止める", async () => {
  const run = async (judge: string) => {
    const { core, pressed } = finalCheckCore(selectPage(), confirmPage([], judge));
    await toFinalCheck(core, NONE);
    return pressed;
  };
  expect(await run(`<button type="button" id="funcForm:ToMkmHantei">見込判定へ</button>`)).toEqual(["funcForm:ToFinalCheck", "funcForm:ToMkmHantei"]);
  expect(await run("")).toEqual(["funcForm:ToFinalCheck"]);
});

test("toFinalCheck: 元のページの変更内容が画面と違えば、見込判定へは進まない", async () => {
  // 選択の段階では同じでも、確認の段階で違えば確認で止まる
  const { core, pressed } = finalCheckCore(selectPage(), confirmPage([added]));
  await expect(toFinalCheck(core, NONE)).rejects.toThrow("確認の画面で止めました");
  expect(pressed).toEqual(["funcForm:ToFinalCheck"]);
  // 選択の段階で追加が違えば、最終確認へも押さない
  const before = finalCheckCore(selectPage(), confirmPage([added]));
  await expect(toFinalCheck(before.core, { added: ["0000000002"], removed: [] })).rejects.toThrow("元のページの変更内容が画面と違う");
  expect(before.pressed).toEqual([]);
  const ok = finalCheckCore(selectPage([added]), confirmPage([added]));
  await toFinalCheck(ok.core, { added: ["0000000002"], removed: [] });
  expect(ok.pressed).toEqual(["funcForm:ToFinalCheck", "funcForm:ToMkmHantei"]);
  // 消して入れ直した授業は、押す前は追加に見え、保存すると変更なしに戻る
  const readded = finalCheckCore(selectPage([added]), confirmPage());
  await toFinalCheck(readded.core, NONE, ["0000000002"]);
  expect(readded.pressed).toEqual(["funcForm:ToFinalCheck", "funcForm:ToMkmHantei"]);
});

test("toFinalCheck: 確認の段階に進めなければ、元のページの文で止める", async () => {
  const s = setup(selectPage(), selectPage());
  await expect(toFinalCheck(s.core, NONE)).rejects.toThrow("履修する授業を選択してください");
});

test("reset: ボタンを押すだけ(確認の通信は vdrive が送る)。変更が残っていれば止める", async () => {
  const s = setup(selectPage([added]), selectPage());
  await resetRegistration(s.core);
  expect(s.steps).toEqual([[{ kind: "click", ref: parseRegistration(s.doc).refs.reset }]]);
  const left = setup(selectPage([added]), selectPage([added]));
  await expect(resetRegistration(left.core)).rejects.toThrow("取り消せたか確かめられませんでした");
});

test("remove: 画面の古い ref ではなく、元のページで見つけた同じ授業の削除ボタンを押す", async () => {
  const s = setup(selectPage([normal]), selectPage());
  await removeCourse(s.core, course("解析学", "0000000001"));
  expect(labels(s.steps, s.doc)).toEqual(["削除"]);
  expect(s.steps[0]![0]!.ref).not.toBe("stale");
});

test("remove: 元のページに無い授業は何も押さない。消えていなければ確かめられなかったと止める", async () => {
  const s = setup(selectPage([normal]));
  await expect(removeCourse(s.core, course("別の授業", "0000000003"))).rejects.toThrow("削除しようとした授業が元のページで見つかりません");
  await expect(removeCourse(s.core, course("解析学", "0000000003"))).rejects.toThrow("見つかりません");
  expect(s.steps).toEqual([]);
  const stay = setup(selectPage([normal]), selectPage([normal]));
  await expect(removeCourse(stay.core, course("解析学", "0000000001"))).rejects.toThrow("削除できたか確かめられませんでした");
});

test("submit: 画面の変更内容が元のページと違えば何も送らない。同じなら提出し、完了しなければ止める", async () => {
  const bad = setup(judgePage(noMailBox(false), [added]), DONE);
  await expect(submitRegistration(bad.core, false, NONE)).rejects.toThrow("提出を止めました");
  expect(bad.steps).toEqual([]);
  const ok = setup(judgePage(noMailBox(false), [added]), DONE);
  await submitRegistration(ok.core, false, { added: ["0000000002"], removed: [] });
  expect(refs(ok.steps, ok.doc)).toEqual(["funcForm:submit"]);
  const notDone = setup(judgePage(noMailBox(false)), judgePage(noMailBox(false)));
  await expect(submitRegistration(notDone.core, false, NONE)).rejects.toThrow("もう一度提出しないでください");
  expect(notDone.steps).toHaveLength(1);
});

const row = (id: string, checked: boolean, code = "0000000001") =>
  `<tr class="jugyo-normal"><td><div class="ui-chkbox"><div id="${id}" class="ui-chkbox-box${checked ? " ui-state-active" : ""}"></div></div></td><td></td><td>${code} ${id}</td></tr>`;
const dialogPage = (rows: string) =>
  `<div id="kmd00403:dialog" aria-hidden="false"><a class="ui-dialog-titlebar-close" id="close"></a><span class="listTitle">火曜 2限</span>
   <div class="ui-datatable" id="x:jugyoList"><table><thead><tr><th>選択</th><th>エラー</th><th>授業科目</th></tr></thead><tbody>${rows}</tbody></table></div>
   <button type="button" id="ok"><span>確定</span></button></div>`;
const TITLE = "火曜 2限";
const a = card("jugyo-select", "a", "0000000001");
const b = card("jugyo-select", "b", "0000000002");

test("choose: 違う授業の枠だけ押して確定。変更が無ければ確定だけ", async () => {
  const s = setup(dialogPage(row("a", false) + row("b", true, "0000000002")), selectPage([a, b]));
  await chooseCandidates(s.core, TITLE, { "0000000001": true, "0000000002": true });
  expect(refs(s.steps, s.doc)).toEqual(["a", "ok"]);
  const none = setup(dialogPage(row("a", false)));
  await chooseCandidates(none.core, TITLE, {});
  expect(refs(none.steps, none.doc)).toEqual(["ok"]);
});

test("choose: 変更不可(鍵)の授業の枠は、違っていても押さない", async () => {
  const s = setup(dialogPage(row("a", false).replace("jugyo-normal", "jugyo-no-delete") + row("b", false, "0000000002")), selectPage([b]));
  await chooseCandidates(s.core, TITLE, { "0000000001": true, "0000000002": true });
  expect(refs(s.steps, s.doc)).toEqual(["b", "ok"]);
});

test("choose: 小窓の題が違えば何も押さない。小窓が開いていなくても同じ", async () => {
  const s = setup(dialogPage(row("a", false)));
  await expect(chooseCandidates(s.core, "月曜 1限", { "0000000001": true })).rejects.toThrow("選んだコマのものではありません");
  const closed = setup("<p></p>");
  await expect(chooseCandidates(closed.core, TITLE, {})).rejects.toThrow(STAGE_CHANGED);
  await expect(cancelAdd(closed.core)).rejects.toThrow(STAGE_CHANGED);
  expect([s.steps, closed.steps]).toEqual([[], []]);
});

test("choose: 入れたはずの授業が元のページに無ければ、確かめられなかったと止める", async () => {
  const s = setup(dialogPage(row("a", false)), selectPage([]));
  await expect(chooseCandidates(s.core, TITLE, { "0000000001": true })).rejects.toThrow("追加できたか確かめられませんでした");
  const off = setup(dialogPage(row("a", true)), selectPage([a]));
  await expect(chooseCandidates(off.core, TITLE, { "0000000001": false })).rejects.toThrow("追加できたか確かめられませんでした");
});

test("cancelAdd: ✕ を押す", async () => {
  const s = setup(dialogPage(row("a", false)));
  await cancelAdd(s.core);
  expect(refs(s.steps, s.doc)).toEqual(["close"]);
});

const syllabusPage = (dialog: string) =>
  `<button type="button" id="syl">シラバス</button>${dialog}`;
const syllabusDialog = `<div id="pkx02301:dialog" aria-hidden="false"><span class="ui-dialog-title">シラバス照会</span><a class="ui-dialog-titlebar-close" id="x"></a>
  <div class="rowStyle rowMargin"><div class="ui-widget-header">授業コード・授業科目</div><div class="ui-widget-content"><div>0010010101 情報リテラシー</div></div></div></div>`;

test("readCourseSyllabus: シラバスのボタン → 閉じる の順に押し、詳細を返す", async () => {
  const s = setup(syllabusPage(syllabusDialog));
  const detail = await readCourseSyllabus(s.core, refOf(s.doc.getElementById("syl")));
  expect(refs(s.steps, s.doc)).toEqual(["syl", "x"]);
  expect([detail.code, detail.title]).toEqual(["0010010101", "情報リテラシー"]);
});

test("readCourseSyllabus: 小窓が読めなければ ParseError(閉じる手順は送らない)、ref が無ければ何も押さない", async () => {
  const none = setup(syllabusPage(""));
  await expect(readCourseSyllabus(none.core, refOf(none.doc.getElementById("syl")))).rejects.toThrow("小窓");
  expect(refs(none.steps, none.doc)).toEqual(["syl"]);
  await expect(readCourseSyllabus(none.core, "")).rejects.toThrow("シラバス");
  expect(none.steps).toHaveLength(1);
});

test("readCourseSyllabus: 閉じる通信が失敗しても詳細は返す", async () => {
  const s = setup(syllabusPage(syllabusDialog));
  let n = 0;
  const core = { runLive: (op: Parameters<Core["runLive"]>[0]) => op({ doc: s.doc, drive: async () => { if (n++) throw new Error("close failed"); return "done"; } } as never) } as unknown as Core;
  expect((await readCourseSyllabus(core, refOf(s.doc.getElementById("syl")))).title).toBe("情報リテラシー");
});

test("openAdd: コマ(または不定期)の追加を元のページで探して押してから候補を読む。見つからなければ止める", async () => {
  const withDialog = selectPage([], FINAL + `<button type="button" id="add">追加</button>`) + dialogPage(row("a", true));
  const irregular = setup(withDialog);
  const r = await openAdd(irregular.core, "irregular");
  expect(refs(irregular.steps, irregular.doc)).toEqual(["add"]);
  expect([r.title, r.list.map((c) => c.checked)]).toEqual([TITLE, [true]]);
  const slot = setup(selectPage() + dialogPage(row("a", true)));
  await openAdd(slot.core, { day: 0, period: 1 });
  expect(labels(slot.steps, slot.doc)).toEqual(["追加"]);
  const none = setup(selectPage());
  await expect(openAdd(none.core, "irregular")).rejects.toThrow("追加");
  await expect(openAdd(none.core, { day: 5, period: 9 })).rejects.toThrow("追加");
  await expect(openAdd(none.core, { day: 0, period: 1 })).rejects.toThrow("小窓");
  expect(parseRegCandidates(none.doc)).toBeNull();
});
