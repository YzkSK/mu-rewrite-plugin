import type { Core, LiveCtx } from "./core";
import { ParseError } from "./errors";
import { resolveRef } from "./driver/locator";
import { requestOfButton, type ExportRequest } from "./exportForm";
import { parseNews } from "./parse/news";
import { parseNewsAttachments } from "./parse/newsAttachments";
import type { NewsDetail, NewsPage } from "./types";

/** 生きたページ(掲示板)を読む。操作は press や下の操作名で、読んだ結果の ref を使う */
export const readNews = (core: Core): Promise<NewsPage> => core.runLive((live) => withAttachments(live, parseNews));

/** 検索欄を入れて検索を押す。ref は同じ複製を読み直して取る(読んだ時から描き直されていても外れない) */
export const searchNews = (core: Core, q: { keyword: string; course: string }): Promise<void> =>
  core.runLive(async (live) => {
    const p = parseNews(live.doc);
    if (!p.searchRef) throw new ParseError("掲示板の検索ボタンがありません");
    await live.drive([
      { kind: "set", ref: p.keywordRef, value: q.keyword },
      { kind: "set", ref: p.courseRef, value: q.course },
      { kind: "click", ref: p.searchRef },
    ]);
  });

/** グループの「更新」は、確認の OK のあと、そのグループの掲示をすべて既読にする(利用者が実ページで確認) */
export const markAllReadNews = (core: Core, groupTitle: string): Promise<void> =>
  core.runLive(async (live) => {
    const p = parseNews(live.doc);
    const g = p.groups?.find((x) => x.title === groupTitle);
    if (!g) throw new ParseError("掲示のグループがありません");
    if (!g.items.some((i) => i.unread)) throw new ParseError("未読の掲示がありません");
    if (!g.updateRef || !p.confirmYesRef) throw new ParseError("すべて既読にするボタンがありません");
    await live.drive([
      { kind: "click", ref: g.updateRef },
      { kind: "click", ref: p.confirmYesRef },
    ]);
  });

// 押した詳細の中身を覚える。押したボタンに印を付けると、ajax で詳細が描き直されたとき消えて毎回押してしまう
const pressedFor = new WeakMap<Document, string>();

/**
 * parse した詳細に添付も付けて返す。添付があれば「添付資料を確認」を押して(同じ詳細では 1 回だけ)、開いた添付ダイアログのファイルを読む。
 * 添付が無い詳細では、前の掲示の添付ダイアログが開いたまま残っていても読まない
 */
export async function withAttachments<P extends { detail: NewsDetail | null }>(live: LiveCtx, parse: (doc: Document) => P): Promise<P> {
  let page = parse(live.doc);
  const attachRef = page.detail?.attachRef;
  if (!page.detail || !attachRef) {
    pressedFor.delete(live.doc);
    return page;
  }
  const key = JSON.stringify(page.detail.fields);
  if (pressedFor.get(live.doc) !== key) {
    await live.drive([{ kind: "click", ref: attachRef }]);
    pressedFor.set(live.doc, key);
    page = parse(live.doc);
  }
  if (page.detail) page.detail.attachments = parseNewsAttachments(live.doc);
  return page;
}

/**
 * ダウンロードボタン(ref)の ajax を送ってから、元の画面が続けて押す隠しの submit ボタンと同じ POST を組み立てる(送るのは画面側のフォーム)。
 * 隠しボタンは同じ行にある
 */
export const newsDownload = (core: Core, ref: string): Promise<ExportRequest> =>
  core.runLive(async (live) => {
    await live.drive([{ kind: "click", ref }]);
    const row = resolveRef(live.doc, ref)?.closest(".tableDownloadRow");
    // ダウンロードボタンも type=submit なので、絵(fa-download)の無いほう(実機で確認)
    const submit = [...(row?.querySelectorAll<HTMLButtonElement>('button[type="submit"]') ?? [])].find((b) => !b.querySelector(".fa-download"));
    const form = submit?.closest("form");
    if (!submit || !form) throw new ParseError("添付ファイルのダウンロードボタンがありません");
    return requestOfButton(submit, form);
  });
