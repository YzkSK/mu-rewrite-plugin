import type { Core } from "./core";
import type { DriveStep } from "./driver/drive";
import { resolveRef } from "./driver/locator";
import { ParseError } from "./errors";
import { parseRegCandidates, parseRegistration } from "./parse/registration";
import { parseSyllabusDetail } from "./parse/syllabusDetail";
import type { RegCandidates, RegistrationPage, SyllabusDetail } from "./types";

/** 生きたページの履修登録を読む。操作は press や操作名で、読んだ結果の ref を使う */
export const readRegistration = (core: Core): Promise<RegistrationPage> => core.runLive(async (live) => parseRegistration(live.doc));

const click = (ref: string): DriveStep => ({ kind: "click", ref });

const need = <T>(v: T | null | undefined | "", what: string): T => {
  if (!v) throw new ParseError(`履修登録の${what}がありません`);
  return v;
};

/** 同じ複製を読み直して手順を作り、1 回で drive する(読んだ時から描き直されていても ref が外れない) */
const drive = (core: Core, build: (p: RegistrationPage, doc: Document) => DriveStep[]): Promise<void> =>
  core.runLive(async (live) => {
    await live.drive(build(parseRegistration(live.doc), live.doc));
  });

/** 画面下のボタン 1 つを押す */
const press = (core: Core, ref: (refs: RegistrationPage["refs"]) => string, what: string) => drive(core, (p) => [click(need(ref(p.refs), what))]);

export const next = (core: Core) => press(core, (r) => r.next, "「次へ」ボタン");
/** 最終確認へ進み、エラーが無ければ(「見込判定へ」があれば)見込判定まで続けて進む。どちらも申請はしない */
export const toFinalCheck = async (core: Core): Promise<void> => {
  await press(core, (r) => r.finalCheck, "「最終確認へ」ボタン");
  // ページごと差し替わることがあるので、読み直してから続ける
  await core.runLive(async (live) => {
    const p = parseRegistration(live.doc);
    if (p.stage === "confirm" && p.refs.toJudge) await live.drive([click(p.refs.toJudge)]);
  });
};
export const toJudge = (core: Core) => press(core, (r) => r.toJudge, "「見込判定へ」ボタン");
export const back = (core: Core) => press(core, (r) => r.back, "「授業の選択へ戻る」ボタン");
/** ページ内の確認は画面が先に出す。確認つきの通信は vdrive が data-pfconfirmcommand から送る */
export const resetRegistration = (core: Core) => press(core, (r) => r.reset, "「操作リセットする」ボタン");

export const removeCourse = (core: Core, removeRef: string) => drive(core, () => [click(need(removeRef, "削除ボタン"))]);

/** 授業のシラバスのボタンで同じ画面に開く小窓を読み、元の ✕ と同じ通信で閉じる */
export const readCourseSyllabus = (core: Core, syllabusRef: string): Promise<SyllabusDetail> =>
  core.runLive(async (live) => {
    await live.drive([click(need(syllabusRef, "シラバスのボタン"))]);
    const detail = need(parseSyllabusDetail(live.doc), "シラバスの小窓");
    // 閉じるのに失敗しても読んだ詳細は返す
    await live.drive([click(detail.closeRef)]).catch(() => undefined);
    return detail;
  });

/** コマの「追加」で小窓を開き、候補を読む */
export const openAdd = (core: Core, addRef: string): Promise<Pick<RegCandidates, "title" | "list">> =>
  core.runLive(async (live) => {
    await live.drive([click(need(addRef, "追加ボタン"))]);
    const { title, list } = need(parseRegCandidates(live.doc), "追加の小窓");
    return { title, list };
  });

/** checked は boxRef → 入れたい状態。今と違う枠だけ押して「確定」(小窓は閉じる) */
export const chooseCandidates = (core: Core, checked: Record<string, boolean>): Promise<void> =>
  core.runLive(async (live) => {
    const c = need(parseRegCandidates(live.doc), "追加の小窓");
    // 変更不可(鍵)の授業の枠は押さない(画面で選べなくしてあるが、念のためここでも守る)
    const flips = c.list.filter((r) => r.boxRef && r.status !== "locked" && (checked[r.boxRef] ?? r.checked) !== r.checked).map((r) => click(r.boxRef));
    await live.drive([...flips, click(need(c.confirmRef, "確定ボタン"))]);
  });

export const cancelAdd = (core: Core): Promise<void> =>
  core.runLive(async (live) => {
    await live.drive([click(need(need(parseRegCandidates(live.doc), "追加の小窓").closeRef, "閉じるボタン"))]);
  });

/** 「確認メールを配信しない」の今の状態が noMail と違うときだけ枠を押してから提出 */
export const submitRegistration = (core: Core, noMail: boolean): Promise<void> =>
  drive(core, (p, doc) => {
    const submit = click(need(p.refs.submit, "「提出」ボタン"));
    const now = !!resolveRef(doc, p.noMailRef)?.classList.contains("ui-state-active");
    return now === noMail ? [submit] : [click(need(p.noMailRef, "「確認メールを配信しない」のチェック")), submit];
  });
