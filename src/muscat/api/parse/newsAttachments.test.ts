import { expect, test } from "bun:test";
import { resolveRef } from "../driver/locator";
import { parseNewsAttachments } from "./newsAttachments";

const row = (name: string) =>
  `<div class="tableDownloadRow"><div class="fileListCell downLoadCellFilNm">${name}</div>
  <div class="fileListCell alignRight"><button id="a" type="submit"><span class="fa fa-download"></span></button><button id="b" type="submit" class="dispNone">非表示</button></div></div>`;
const dialog = (hidden: string, rows: string) =>
  new DOMParser().parseFromString(`<div id="pkx02201:dialog" aria-hidden="${hidden}"><form id="pkx02201:ch"><div class="fileListArea"><div class="fileList">${rows}</div></div></form></div>`, "text/html");

test("添付ダイアログ: 行ごとにファイル名(サイズ付き)と、隠しボタンでなくダウンロードボタンの ref", () => {
  const d = dialog("false", row("課題.pdf(142KB)") + row("b.docx(1MB)"));
  const files = parseNewsAttachments(d);
  expect(files.map((f) => f.name)).toEqual(["課題.pdf(142KB)", "b.docx(1MB)"]);
  expect(resolveRef(d, files[0]!.ref)?.id).toBe("a");
});

test("添付ダイアログ: 開いていない(aria-hidden=true)・無いときは空", () => {
  expect(parseNewsAttachments(dialog("true", row("x")))).toEqual([]);
  expect(parseNewsAttachments(new DOMParser().parseFromString("<p>x</p>", "text/html"))).toEqual([]);
});
