import { expect, test } from "bun:test";
import { resolveRef } from "../driver/locator";
import { parseRegCandidates } from "./registration";

const row = (cls: string, code: string, name: string, checked: boolean) =>
  `<tr class="${cls}"><td class="ui-selection-column"><div class="ui-chkbox"><div class="ui-chkbox-box${checked ? " ui-state-active" : ""}"></div></div></td>
   <td></td><td>${code} ${name}<span class="sign">複数回</span><button type="button"><i class="fa fa-book"></i></button></td><td>教員A</td><td>有明５－４０１</td><td>有明</td><td>2.0</td></tr>`;

const dialog = (hidden: "true" | "false", rows: string) =>
  new DOMParser().parseFromString(
    `<div id="kmd00403:dialog" aria-hidden="${hidden}"><div class="ui-dialog-titlebar"><a class="ui-dialog-titlebar-close"></a></div><span class="listTitle">火曜 2限</span>
     <div id="kmd00403:ch:jugyoList" class="ui-datatable"><table><thead><tr><th>選択</th><th>エラー</th><th>授業科目</th><th>教員氏名</th><th>教室</th><th>キャンパス</th><th>単位数</th></tr></thead><tbody>${rows}</tbody></table></div>
     <button type="button"><span>確定</span></button></div>`,
    "text/html",
  );

test("開いた小窓の候補: 授業・チェック・状態・各 ref", () => {
  const d = dialog("false", row("jugyo-normal", "0000000001", "解析学", true) + row("jugyo-select", "0000000002", "代数学", false));
  const c = parseRegCandidates(d)!;
  expect(c.title).toBe("火曜 2限");
  expect(c.list[0]).toMatchObject({ name: "解析学", code: "0000000001", teacher: "教員A", credits: "2.0", checked: true, status: "registered" });
  expect(c.list[1]).toMatchObject({ name: "代数学", checked: false, status: "selected" });
  expect(resolveRef(d, c.list[1]!.boxRef)?.classList.contains("ui-chkbox-box")).toBe(true);
  expect(resolveRef(d, c.confirmRef)?.textContent).toBe("確定");
  expect(resolveRef(d, c.closeRef)?.classList.contains("ui-dialog-titlebar-close")).toBe(true);
});

test("教室の欄の DataView の見出し(表示切り替えの div のボタン)は教室に入れない", () => {
  const dv = `<div class="ui-dataview innerList"><div class="ui-dataview-header"><div class="ui-dataview-layout-options"><div class="ui-button"><span class="ui-button-text">ui-button</span></div></div></div><div class="ui-dataview-content">未使用</div></div>`;
  const d = dialog("false", row("jugyo-normal", "0000000001", "解析学", true).replace("<td>有明５－４０１</td><td>有明</td>", `<td>${dv}</td><td>オンライン</td>`));
  expect(parseRegCandidates(d)!.list[0]!.room).toBe("オンライン");
});

test("小窓が無い・閉じている → null", () => {
  expect(parseRegCandidates(new DOMParser().parseFromString("<p></p>", "text/html"))).toBeNull();
  expect(parseRegCandidates(dialog("true", row("jugyo-normal", "0000000001", "解析学", true)))).toBeNull();
});
