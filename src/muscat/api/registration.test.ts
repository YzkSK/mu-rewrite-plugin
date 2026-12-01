import { expect, test } from "bun:test";
import type { Core } from "./core";
import type { DriveStep } from "./driver/drive";
import { resolveRef } from "./driver/locator";
import { refOf } from "./parse/liveFields";
import { cancelAdd, chooseCandidates, openAdd, readCourseSyllabus, removeCourse, resetRegistration, submitRegistration, toFinalCheck } from "./registration";
import { parseRegCandidates, parseRegistration } from "./parse/registration";

/** 渡された Document を live にして、drive に来た手順を取り出す */
const setup = (html: string) => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const steps: DriveStep[][] = [];
  const core = { runLive: (op: Parameters<Core["runLive"]>[0]) => op({ doc, drive: async (s: DriveStep[]) => (steps.push(s), "done") }) } as unknown as Core;
  return { doc, core, steps };
};
const refs = (steps: DriveStep[][], doc: Document) => steps.flat().map((s) => resolveRef(doc, s.ref)?.id || resolveRef(doc, s.ref)?.className);

const noMailBox = (active: boolean) =>
  `<div><div class="ui-chkbox"><div id="nomail" class="ui-chkbox-box${active ? " ui-state-active" : ""}"></div></div><label>確認メールを配信しない</label></div>`;
const finalPage = (box: string) =>
  `<form id="funcForm"><p>提出ボタンをクリックしてください</p>${box}<button type="button" id="funcForm:submit">提出</button><button type="button" id="funcForm:j_id_5f">操作リセットする</button></form>`;

test("submit(true): チェックが外れていれば枠を押してから提出、入っていれば提出だけ", async () => {
  const off = setup(finalPage(noMailBox(false)));
  await submitRegistration(off.core, true);
  expect(refs(off.steps, off.doc)).toEqual(["nomail", "funcForm:submit"]);
  const on = setup(finalPage(noMailBox(true)));
  await submitRegistration(on.core, true);
  expect(refs(on.steps, on.doc)).toEqual(["funcForm:submit"]);
  const same = setup(finalPage(noMailBox(false)));
  await submitRegistration(same.core, false);
  expect(refs(same.steps, same.doc)).toEqual(["funcForm:submit"]);
});

test("部品が無ければ ParseError で何も送らない", async () => {
  const noSubmit = setup(`<form id="funcForm"><p>提出ボタンをクリックしてください</p></form>`);
  await expect(submitRegistration(noSubmit.core, false)).rejects.toThrow("提出");
  const noBox = setup(finalPage(""));
  await expect(submitRegistration(noBox.core, true)).rejects.toThrow("確認メール");
  await expect(toFinalCheck(noBox.core)).rejects.toThrow("最終確認");
  await expect(removeCourse(noBox.core, "")).rejects.toThrow("削除");
  expect([noSubmit.steps, noBox.steps]).toEqual([[], []]);
});

test("toFinalCheck: 確認へ進んで「見込判定へ」があれば続けて押す。無ければ確認で止める", async () => {
  const confirm = (judge: string) => `<form id="funcForm"><p>見込判定へ進んでください</p>${judge}<button type="button" id="back">授業の選択へ戻る</button></form>`;
  const run = async (judge: string) => {
    const s = setup(`<form id="funcForm"><p>履修する授業を選択してください</p><button type="button" id="funcForm:ToFinalCheck">最終確認へ</button></form>`);
    const pressed: string[] = [];
    // 最終確認へを押したら確認の段階の新しいページに差し替わる(runLive ごとに今のページを渡す)
    let doc = s.doc;
    const core = { runLive: (op: Parameters<Core["runLive"]>[0]) => op({ doc, drive: async (steps: DriveStep[]) => {
      pressed.push(...steps.map((st) => resolveRef(doc, st.ref)!.id));
      doc = new DOMParser().parseFromString(confirm(judge), "text/html");
      return "done";
    } } as never) } as unknown as Core;
    await toFinalCheck(core);
    return pressed;
  };
  expect(await run(`<button type="button" id="funcForm:ToMkmHantei">見込判定へ</button>`)).toEqual(["funcForm:ToFinalCheck", "funcForm:ToMkmHantei"]);
  expect(await run("")).toEqual(["funcForm:ToFinalCheck"]);
});

test("reset: ボタンを押すだけ(確認の通信は vdrive が送る)", async () => {
  const s = setup(finalPage(""));
  await resetRegistration(s.core);
  expect(s.steps).toHaveLength(1);
  expect(s.steps[0]).toEqual([{ kind: "click", ref: parseRegistration(s.doc).refs.reset }]);
});

const row = (id: string, checked: boolean) =>
  `<tr class="jugyo-normal"><td><div class="ui-chkbox"><div id="${id}" class="ui-chkbox-box${checked ? " ui-state-active" : ""}"></div></div></td><td></td><td>0000000001 ${id}</td></tr>`;
const dialogPage = (rows: string) =>
  `<div id="kmd00403:dialog" aria-hidden="false"><a class="ui-dialog-titlebar-close" id="close"></a><span class="listTitle">火曜 2限</span>
   <div class="ui-datatable" id="x:jugyoList"><table><thead><tr><th>選択</th><th>エラー</th><th>授業科目</th></tr></thead><tbody>${rows}</tbody></table></div>
   <button type="button" id="ok"><span>確定</span></button></div>`;

test("choose: 違う枠だけ押して確定。変更が無ければ確定だけ", async () => {
  const s = setup(dialogPage(row("a", false) + row("b", true)));
  const [a, b] = parseRegCandidates(s.doc)!.list.map((r) => r.boxRef);
  await chooseCandidates(s.core, { [a!]: true, [b!]: true });
  expect(refs(s.steps, s.doc)).toEqual(["a", "ok"]);
  const none = setup(dialogPage(row("a", false)));
  await chooseCandidates(none.core, {});
  expect(refs(none.steps, none.doc)).toEqual(["ok"]);
});

test("choose: 変更不可(鍵)の授業の枠は、違っていても押さない", async () => {
  const s = setup(dialogPage(row("a", false).replace("jugyo-normal", "jugyo-no-delete") + row("b", false)));
  const [a, b] = parseRegCandidates(s.doc)!.list.map((r) => r.boxRef);
  await chooseCandidates(s.core, { [a!]: true, [b!]: true });
  expect(refs(s.steps, s.doc)).toEqual(["b", "ok"]);
});

test("choose・cancelAdd: 小窓が開いていなければ ParseError", async () => {
  const s = setup("<p></p>");
  await expect(chooseCandidates(s.core, {})).rejects.toThrow("小窓");
  await expect(cancelAdd(s.core)).rejects.toThrow("小窓");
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

test("openAdd: addRef を押してから候補を読む。小窓が読めなければ ParseError", async () => {
  const s = setup(`<button type="button" id="add">追加</button>${dialogPage(row("a", true))}`);
  const ref = parseRegistration(s.doc).irregularAddRef;
  const r = await openAdd(s.core, ref);
  expect(refs(s.steps, s.doc)).toEqual(["add"]);
  expect([r.title, r.list.map((c) => c.checked)]).toEqual(["火曜 2限", [true]]);
  const none = setup(`<button type="button" id="add">追加</button>`);
  await expect(openAdd(none.core, parseRegistration(none.doc).irregularAddRef)).rejects.toThrow("小窓");
  await expect(openAdd(none.core, "")).rejects.toThrow("追加");
});
