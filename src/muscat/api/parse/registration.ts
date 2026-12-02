import type { RegCandidates, RegCourse, RegistrationPage, RegSlot, RegStage, RegStatus } from "../types";
import { squash } from "./genericControls";
import { buttonByText, refOf } from "./liveFields";
import { roomOf } from "./timetable";

// 段階は本文の文で見分ける。文言が変わったら unknown にして、画面は汎用画面へ戻す
const STAGE_SENTENCES: [string, RegStage][] = [
  ["履修登録が完了しました", "done"],
  ["提出ボタンをクリックしてください", "judge"],
  ["見込判定へ進んでください", "confirm"],
  ["履修する授業を選択してください", "select"],
];

// 実機で見たのは normal・kaktei・no-delete・select・hozon。error は凡例からの推定
const STATUS_BY_CLASS: Record<string, RegStatus> = {
  "jugyo-normal": "registered",
  "jugyo-kaktei": "registered",
  "jugyo-no-delete": "locked",
  "jugyo-select": "selected",
  "jugyo-hozon": "pending",
  "jugyo-error": "error",
};

const text = (el: Element | null | undefined) => squash(el?.textContent);

/** 文字のある、子が改行だけの要素(文の位置を探す) */
const leaves = (root: ParentNode) =>
  [...root.querySelectorAll("*")].filter((e) => !e.matches("script, style") && [...e.children].every((c) => c.tagName === "BR") && text(e));

const numberIn = (s: string) => s.match(/[\d.]+/)?.[0] ?? "";

const signsOf = (el: Element) => [...el.querySelectorAll(".sign")].map((s) => text(s) || s.getAttribute("title") || "").filter(Boolean);
const syllabusRefOf = (el: Element) => refOf(el.querySelector(".fa-book")?.closest("button"));

const statusOf = (el: Element): RegStatus => {
  const status = [...el.classList].map((c) => STATUS_BY_CLASS[c]).find(Boolean) ?? "unknown";
  // 「最終確認へ」で保存した削除の下書きは、未確定のカードに仮削除の画像が付く
  return status === "pending" && el.querySelector('img[src*="KariSakujyo"]') ? "removing" : status;
};

function parseCourse(card: Element): RegCourse {
  const teacher = card.querySelector(".fontB")?.nextElementSibling;
  const spans = teacher?.nextElementSibling?.querySelectorAll("span") ?? [];
  return {
    name: text(card.querySelector(".fontB")),
    teacher: text(teacher),
    room: roomOf(text(spans[0]), text(spans[2])), // 間の span は区切りの「／」
    code: [...card.querySelectorAll("div")].map(text).find((t) => /^\d{10}$/.test(t)) ?? "",
    credits: numberIn(text(card.querySelector(".taniSu"))),
    signs: signsOf(card),
    status: statusOf(card),
    syllabusRef: syllabusRefOf(card),
    removeRef: refOf(buttonByText(card, "削除")),
  };
}

/** コマの授業カード。同じコマに複数あるので全部読む */
const cardsOf = (cell: Element) =>
  [...cell.querySelectorAll(".jugyo-info > *")].filter((c) => [...c.classList].some((k) => k.startsWith("jugyo-")));

function parseSlots(doc: Document): RegSlot[] {
  const rows = doc.querySelectorAll("table.classTable tbody tr");
  return [...rows].flatMap((tr) => {
    const period = parseInt(text(tr.querySelector("td.colJigen")), 10);
    if (!Number.isFinite(period)) return [];
    return [...tr.querySelectorAll("td.colYobi")].map((cell, day) => ({
      day,
      period,
      courses: cardsOf(cell).map(parseCourse),
      addRef: refOf(cell.querySelector(".addBtnArea button.btnAdd")),
    }));
  });
}

/** データ表の行。列は見出しの文字で探す(印の列などで位置がずれるため) */
function tableRows(table: Element | null | undefined) {
  const heads = [...(table?.querySelectorAll("thead th") ?? [])].map(text);
  const rows = [...(table?.querySelectorAll("tbody tr:not(.ui-datatable-empty-message)") ?? [])].filter((tr) => tr.querySelector("td"));
  return rows.map((tr) => {
    const tds = [...tr.querySelectorAll(":scope > td")];
    return { tr, cell: (label: string) => tds[heads.findIndex((h) => h.includes(label))] };
  });
}

/** セルの文字から、ボタン・script・隠れた要素(と drop)を除いたもの。教室のセルには部品(.ui-dataview とボタン)が入っていて「ui-button」が混ざる(実機で確認) */
function shownText(el: Element | undefined, drop = "") {
  const copy = el?.cloneNode(true) as Element | undefined;
  // 追加の小窓の教室の欄には DataView が入り、見出しの表示切り替え(div の .ui-button、文字「ui-button」)が混ざる(実機で確認)
  copy?.querySelectorAll(`script, style, button, .ui-button, .ui-dataview-header, [hidden], .ui-helper-hidden, .ui-helper-hidden-accessible, [style*="display:none"], [style*="display: none"]${drop && `, ${drop}`}`).forEach((n) => n.remove());
  return text(copy);
}

/** 授業科目・教員・教室・単位の列。授業科目のセルは「コード 科目名」+ 札 + シラバスのボタン */
function courseCells(cell: (label: string) => Element | undefined) {
  const m = shownText(cell("授業科目"), ".sign").match(/^(?:(\d{10})\s*)?(.*)$/); // 札の文字は科目名ではない
  return {
    name: m?.[2] ?? "",
    teacher: text(cell("教員")),
    room: roomOf(shownText(cell("教室")), shownText(cell("キャンパス"))),
    code: m?.[1] ?? "",
    credits: numberIn(text(cell("単位"))),
  };
}

/** 不定期科目の表 */
function parseIrregular(doc: Document): RegCourse[] {
  // id の j_id_* は変わりうるので、時間割と同じ枠にある「授業科目」の列のデータ表で探す(「授業を選択」タブの一覧は別の枠)
  const scope = doc.querySelector("table.classTable")?.closest(".ui-tabs-panel") ?? doc;
  const table = [...scope.querySelectorAll(".ui-datatable")].find((t) => [...t.querySelectorAll("thead th")].some((th) => text(th).includes("授業科目")));
  return tableRows(table).map(({ tr, cell }) => {
    const error = cell("エラー");
    const removeRef = refOf(buttonByText(tr, "削除"));
    return {
      ...courseCells(cell),
      signs: signsOf(tr),
      // 表には状態のクラスが無い。削除できない行は変更不可(実機の英語基礎C)
      status: error && (text(error) || error.querySelector("i, img")) ? "error" : removeRef ? "registered" : "locked",
      syllabusRef: syllabusRefOf(tr),
      removeRef,
    };
  });
}

/**
 * 追加の小窓(kmd00403:dialog)の候補。開いていなければ null。
 * 副作用: 操作する要素に data-mu-ref を付ける
 */
export function parseRegCandidates(doc: Document): RegCandidates | null {
  const dialog = doc.getElementById("kmd00403:dialog");
  if (dialog?.getAttribute("aria-hidden") !== "false") return null;
  return {
    title: text(dialog.querySelector(".listTitle")),
    list: tableRows(dialog.querySelector('.ui-datatable[id$="jugyoList"]')).map(({ tr, cell }) => {
      const box = tr.querySelector(".ui-chkbox-box");
      return { ...courseCells(cell), checked: !!box?.classList.contains("ui-state-active"), status: statusOf(tr), boxRef: refOf(box) };
    }),
    confirmRef: refOf(buttonByText(dialog, "確定")),
    closeRef: refOf(dialog.querySelector(".ui-dialog-titlebar-close")),
  };
}

/** 要素の文字を <br> で行に分ける(実機の注意点は 1 つの span に <br> 区切りで全部入っている) */
function linesOf(el: Element): string[] {
  const lines = [""];
  for (const n of el.childNodes) {
    if (n.nodeName === "BR") lines.push("");
    else lines[lines.length - 1] += n.textContent ?? "";
  }
  return lines.map(squash).filter(Boolean);
}

/** 節の名前の「1.」を「1. 」にそろえる */
const sectionName = (e: Element) => text(e).replace(/^(\d+)\.\s*/, "$1. ");

/** 節(span.kinou)ごとの「＜見出し＞」と本文。見出しと本文が同じ行にあっても分ける */
function parseNotice(all: Element[]): RegistrationPage["notice"] {
  const start = all.findIndex((e) => text(e).includes("履修登録の注意点"));
  if (start < 0) return [];
  const out: RegistrationPage["notice"] = [{ section: sectionName(all[start]!), items: [] }];
  for (const e of all.slice(start + 1)) {
    if (e.closest("button")) continue; // 「次へ」の文字
    if (e.classList.contains("kinou")) {
      out.push({ section: sectionName(e), items: [] });
      continue;
    }
    const items = out.at(-1)!.items;
    for (const line of linesOf(e)) {
      const head = line.match(/^＜(.+?)＞\s*(.*)$/);
      if (head) items.push({ title: head[1]!, body: head[2] ? [head[2]] : [] });
      else items.at(-1)?.body.push(line);
    }
  }
  return out.filter((s) => s.items.length);
}

/** 「確認メールを配信しない」のチェックの枠。文字に一番近い、枠のある祖先から探す */
function noMailBox(label: Element | undefined) {
  for (let p = label?.parentElement; p; p = p.parentElement) {
    const box = p.querySelector(".ui-chkbox-box");
    if (box) return box;
  }
  return null;
}

/**
 * 履修登録(Pkx005 注意点 / Kmd004 授業の選択〜完了)。
 * 副作用: 操作する要素に data-mu-ref を付ける
 */
export function parseRegistration(doc: Document): RegistrationPage {
  const all = leaves(doc.body);
  const sentence = STAGE_SENTENCES.find(([s]) => all.some((e) => text(e).includes(s)));
  // 注意点は本文(funcForm)の中だけ。外にはフッターなど関係ない文字がある
  const notice = parseNotice(leaves(doc.getElementById("funcForm") ?? doc.body));
  const stage: RegStage = sentence ? sentence[1] : notice.length ? "notice" : "unknown";
  const message = sentence ? text(all.find((e) => text(e).includes(sentence[0]))) : text(doc.querySelector(".ui-messages-error, .ui-messages-fatal, .ui-message-error"));
  const page = squash(doc.body.textContent);
  // 見出しはアイコンの span を含むので葉にならない。結果は次の兄弟(.ui-accordion-content)
  const judgeHeader = [...doc.querySelectorAll(".ui-accordion-header")].find((h) => text(h).includes("進級見込判定結果"));
  const byId = (id: string) => refOf(doc.getElementById(id));
  return {
    stage,
    term: page.match(/\d{4}年度\s*\d+学期/)?.[0] ?? "",
    // 単位は小数 1 桁。元のページは「20.0」のすぐ後ろに「2026年度」が続くので、桁で切らないと年度までつながる(実機で確認)
    termCredits: page.match(/合計単位\s*(\d+(?:\.\d)?)/)?.[1] ?? "",
    totalCredits: page.match(/履修中単位数合計\s*(\d+(?:\.\d)?)/)?.[1] ?? "",
    message,
    notice,
    slots: parseSlots(doc),
    irregular: parseIrregular(doc),
    // 「追加」は時間割のカードと小窓にもあるので、表の外のものだけ
    irregularAddRef: refOf([...doc.querySelectorAll("button")].find((b) => text(b) === "追加" && !b.closest(".classTable, .ui-dialog"))),
    judge: judgeHeader ? { title: text(judgeHeader), result: text(judgeHeader.nextElementSibling) } : null,
    noMailRef: refOf(noMailBox(all.find((e) => text(e).includes("確認メールを配信しない")))),
    // id の j_id_* は変わりうるので、安定した 3 つ以外はボタンの文字で探す
    refs: {
      next: refOf(buttonByText(doc.getElementById("transitionForm") ?? doc, "次へ")),
      finalCheck: byId("funcForm:ToFinalCheck"),
      reset: refOf(buttonByText(doc, "操作リセットする")),
      toJudge: byId("funcForm:ToMkmHantei"),
      back: refOf(buttonByText(doc, "授業の選択へ戻る")),
      submit: byId("funcForm:submit"),
    },
  };
}
