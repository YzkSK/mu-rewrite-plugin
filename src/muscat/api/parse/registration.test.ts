import { expect, test } from "bun:test";
import { resolveRef } from "../driver/locator";
import { parseRegCandidates, parseRegistration } from "./registration";

// 教室の欄は実機どおり span 3 つ(教室・「／」・キャンパス)
const card = (cls: string, name: string, code = "0000000001", room = "有明５－４０１") =>
  `<div class="${cls}"><div class="fontB">${name}</div><div>教員A</div><div><span>${room}</span><span>／</span><span>オンライン</span></div><div>${code}</div><div class="taniSu">2.0単位</div>
   <span class="sign">オンライン</span><button type="button"><i class="fa fa-book"></i></button><button type="button"><span>削除</span></button></div>`;
const cell = (cards: string[], add = false) =>
  `<td class="colYobi">${add ? `<div class="addBtnArea"><button type="button" class="btnAdd">追加</button></div>` : ""}<div class="jugyo-info">${cards.join("")}</div></td>`;
const row = (period: number, cells: string[]) => `<tr><td class="colJigen">${period}</td>${cells.join("")}</tr>`;
const grid = (rows: string[]) =>
  `<table class="classTable"><thead><tr><th></th><th class="headerYobi">月</th><th class="headerYobi">火</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;

const page = (body: string, stageSentence = "履修する授業を選択してください") =>
  new DOMParser().parseFromString(
    `<form id="funcForm"><p>${stageSentence}</p><h3>2026年度 4学期</h3><div class="alignRight">4学期合計単位 16.0</div><span>履修中単位数合計 20.0</span><span>2026年度</span>${body}
     <button type="button" id="funcForm:ToFinalCheck">最終確認へ</button><button type="button" id="funcForm:j_id_5f">操作リセットする</button></form>`,
    "text/html",
  );

test("select: 火 1・2限に同じ授業、月 4限 no-delete", () => {
  const d = page(
    grid([
      row(1, [cell([]), cell([card("jugyo-normal", "解析学")])]),
      row(2, [cell([]), cell([card("jugyo-normal", "解析学")], true)]),
      row(4, [cell([card("jugyo-no-delete", "実験", "0000000002", "未使用")]), cell([])]),
    ]),
  );
  const p = parseRegistration(d);
  expect(p.stage).toBe("select");
  expect(p.term).toBe("2026年度 4学期");
  expect([p.termCredits, p.totalCredits]).toEqual(["16.0", "20.0"]);
  const at = (day: number, period: number) => p.slots.find((s) => s.day === day && s.period === period)!;
  expect(at(1, 1).courses[0]).toMatchObject({ name: "解析学", teacher: "教員A", room: "有明５－４０１".normalize("NFKC"), code: "0000000001", credits: "2.0", signs: ["オンライン"], status: "registered" });
  expect(at(1, 2).courses[0]!.name).toBe("解析学");
  expect(at(0, 4).courses[0]).toMatchObject({ status: "locked", room: "オンライン" });
  expect(resolveRef(d, at(1, 2).addRef)?.classList.contains("btnAdd")).toBe(true);
  expect(at(1, 1).addRef).toBe("");
  expect(resolveRef(d, at(1, 1).courses[0]!.removeRef)?.textContent).toBe("削除");
  expect(resolveRef(d, at(1, 1).courses[0]!.syllabusRef)?.querySelector(".fa-book")).not.toBeNull();
  expect(p.refs.finalCheck).not.toBe("");
  expect(p.refs.reset).not.toBe("");
  expect(p.refs.submit).toBe("");
});

test("同じコマに 2 件 → 両方出す", () => {
  const p = parseRegistration(page(grid([row(1, [cell([card("jugyo-normal", "甲", "0000000001"), card("jugyo-select", "乙", "0000000002")])])])));
  expect(p.slots[0]!.courses.map((c) => [c.name, c.status])).toEqual([["甲", "registered"], ["乙", "selected"]]);
});

test("未確定(hozon)に仮削除の画像が付けば removing、無ければ pending", () => {
  const removing = card("jugyo-hozon", "甲", "0000000001").replace("</div>", `<img src="/x/Icon_KariSakujyo_jp.png.xhtml"></div>`);
  const p = parseRegistration(page(grid([row(1, [cell([removing, card("jugyo-hozon", "乙", "0000000002")])])])));
  expect(p.slots[0]!.courses.map((c) => [c.name, c.status])).toEqual([["甲", "removing"], ["乙", "pending"]]);
});

test("未知のクラス jugyo-foo は registered にせず unknown", () => {
  const p = parseRegistration(page(grid([row(1, [cell([card("jugyo-foo", "謎")])])])));
  expect(p.slots[0]!.courses[0]!.status).toBe("unknown");
});

test("不定期科目: 科目名・教員・削除と追加の ref(時間割の追加は数えない)", () => {
  const irregular = `<div id="x:j_id_zz" class="ui-datatable listTable"><table><thead><tr><th>エラー</th><th>授業科目</th><th></th><th>教員氏名</th><th>教室</th></tr></thead>
    <tbody><tr><td></td><td>0000000009 集中講義<span class="sign">複数回</span></td><td></td><td>教員B</td><td>未使用</td><td><button type="button"><span>削除</span></button></td></tr>
      <tr><td></td><td>0000000010 英語基礎</td><td></td><td>教員C</td><td>未使用</td><td></td></tr></tbody></table></div>
    <button type="button" id="funcForm:tabArea:gakkiT02:0:j_id_fk"><span>追加</span></button>`;
  // 「授業を選択」タブの一覧(同じ「授業科目」の列)は別の枠なので拾わない
  const otherTab = `<div class="ui-tabs-panel"><div class="ui-datatable listTable"><table><thead><tr><th>授業科目</th></tr></thead><tbody><tr><td>別タブの授業</td></tr></tbody></table></div></div>`;
  const d = page(`${otherTab}<div class="ui-tabs-panel">${grid([row(1, [cell([], true)])])}${irregular}</div>`);
  const p = parseRegistration(d);
  expect(p.irregular[0]).toMatchObject({ name: "集中講義", teacher: "教員B", code: "0000000009", status: "registered", signs: ["複数回"] });
  expect(p.irregular[0]!.removeRef).not.toBe("");
  expect(p.irregular[1]).toMatchObject({ name: "英語基礎", status: "locked", removeRef: "" }); // 削除の無い行は変更不可
  expect(resolveRef(d, p.irregularAddRef)?.id).toBe("funcForm:tabArea:gakkiT02:0:j_id_fk");
});

test("候補・不定期の教室: 教室の列に入った部品のボタン・script の文字を読まない", () => {
  const room = `<td class="colOtherName1"><div class="ui-dataview innerList ui-dataview-list"><div class="ui-dataview-header"><button type="button"><span class="ui-button-text">ui-button</span></button></div><div class="ui-dataview-content">未使用<script>PrimeFaces.cw("DataView","x",{});</script></div></div></td>`;
  const dialog = `<div id="kmd00403:dialog" aria-hidden="false"><div class="ui-datatable" id="kmd00403:ch:jugyoList"><table><thead><tr><th></th><th>授業科目</th><th>教員</th><th>教室</th><th>キャンパス</th></tr></thead>
    <tbody><tr data-rk="2026|1"><td class="ui-selection-column"><div class="ui-chkbox-box"></div></td><td>0000000009 集中講義</td><td>教員B</td>${room}<td>オンライン</td></tr></tbody></table></div></div>`;
  expect(parseRegCandidates(page(dialog))!.list[0]!.room).toBe("オンライン");
});

test("段階: 4 つの文でそれぞれ、どれも無ければ unknown(エラー文は message)", () => {
  const stage = (s: string) => parseRegistration(page("", s)).stage;
  expect(stage("履修する授業を選択してください")).toBe("select");
  expect(stage("見込判定へ進んでください")).toBe("confirm");
  expect(stage("提出ボタンをクリックしてください")).toBe("judge");
  expect(stage("履修登録が完了しました")).toBe("done");
  expect(parseRegistration(page("", "履修する授業を選択してください")).message).toBe("履修する授業を選択してください");
  const err = parseRegistration(new DOMParser().parseFromString(`<form id="funcForm"><div class="ui-messages-error">エラーです</div></form>`, "text/html"));
  expect([err.stage, err.message]).toEqual(["unknown", "エラーです"]);
});

test("notice: ＜…＞ ごとの注意点(funcForm の外の文字は入れない)と、transitionForm の「次へ」", () => {
  const d = new DOMParser().parseFromString(
    `<form id="transitionForm"><button type="button"><span>次へ</span></button></form>
     <form id="funcForm"><span class="kinou">1.履修登録の注意点</span><label><span>＜人数制限について＞ <br>抽選です。 <br>締切に注意。 <br><br></span></label>
       <span class="kinou">2.履修登録</span><label><span>＜取消について＞　取消は不可です。</span></label></form>
     <form id="footerForm"><p>Copyright</p></form>`,
    "text/html",
  );
  const p = parseRegistration(d);
  expect(p.stage).toBe("notice");
  expect(p.notice).toEqual([
    { section: "1. 履修登録の注意点", items: [{ title: "人数制限について", body: ["抽選です。", "締切に注意。"] }] },
    { section: "2. 履修登録", items: [{ title: "取消について", body: ["取消は不可です。"] }] },
  ]);
  expect(resolveRef(d, p.refs.next)?.textContent).toBe("次へ");
});

test("judge: 結果の見出しと文、メールを配信しないチェック", () => {
  const d = page(
    `<div class="ui-accordion"><div class="ui-accordion-header" role="tab"><span class="ui-icon ui-icon-triangle-1-s"></span>【進級見込判定結果】 判定日付：2026/12/03</div>
     <div class="ui-accordion-content" role="tabpanel"> <div class="msgLine"><span class="noErrMsg">エラーはありません。</span> </div></div></div>
     <div><div class="ui-chkbox"><div class="ui-chkbox-box"></div></div><label>確認メールを配信しない</label></div>
     <button type="button" id="funcForm:submit">提出</button>`,
    "提出ボタンをクリックしてください",
  );
  const p = parseRegistration(d);
  expect(p.judge!.title).toContain("進級見込判定結果");
  expect(p.judge!.result).toBe("エラーはありません。");
  expect(resolveRef(d, p.noMailRef)?.classList.contains("ui-chkbox-box")).toBe(true);
  expect(p.refs.submit).not.toBe("");
});
