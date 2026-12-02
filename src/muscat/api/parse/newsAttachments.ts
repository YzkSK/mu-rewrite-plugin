import { assignRef } from "../driver/locator";
import type { NewsAttachment } from "../types";
import { squash } from "./genericControls";

/**
 * 添付ダイアログ。開いている(aria-hidden="false")ときだけ。ファイル 1 つが .tableDownloadRow 1 行。
 * ref は行の中のダウンロードボタン。id は動的なので、ボタンの中の絵(fa-download)で見分ける(実機で確認)
 */
export function parseNewsAttachments(doc: Document): NewsAttachment[] {
  const dialog = doc.getElementById("pkx02201:dialog");
  if (!dialog || dialog.getAttribute("aria-hidden") !== "false") return [];
  const files: NewsAttachment[] = [];
  for (const row of dialog.querySelectorAll(".tableDownloadRow")) {
    const button = [...row.querySelectorAll("button")].find((b) => b.querySelector(".fa-download"));
    if (button) files.push({ name: squash(row.querySelector(".downLoadCellFilNm")?.textContent ?? ""), ref: assignRef(button) });
  }
  return files;
}
