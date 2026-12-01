import type { Core } from "./core";
import type { DriveStep } from "./driver/drive";
import { resolveRef } from "./driver/locator";
import { NoticeError, ParseError } from "./errors";
import { parseRegCandidates, parseRegistration } from "./parse/registration";
import { squash } from "./parse/genericControls";
import { parseSyllabusDetail } from "./parse/syllabusDetail";
import { coursesOf, draftCodes, hasUnknownCourse, sameCourse, sameDraft, UNREADABLE_MESSAGE, type RegDraft } from "./registrationChanges";
import type { RegAddTarget, RegCandidates, RegCourse, RegistrationPage, RegStage, SyllabusDetail } from "./types";

// 元のページを正とする。操作のたびに生きたページを読み直し、対象・段階・ボタンの文字を確かめてから押す。
// 押したあとはページごと差し替わることがあるので、結果は別の runLive で読み直して確かめる

/** 生きたページの履修登録を読む */
export const readRegistration = (core: Core): Promise<RegistrationPage> => core.runLive(async (live) => parseRegistration(live.doc));

const click = (ref: string): DriveStep => ({ kind: "click", ref });

const need = <T>(v: T | null | undefined | "", what: string): T => {
  if (!v) throw new ParseError(`履修登録の${what}がありません`);
  return v;
};

const STAGE_CHANGED = "画面の段階が変わっています。読み直してから操作してください";
const DIALOG_ID = "kmd00403:dialog";
const DRAFT_DIFFERS = "元のページの変更内容が画面と違うため、止めました。内容を確かめ直してください";

/** 今の元のページを読み、段階(と、必要なら読めない授業の有無)を確かめる。違えば何も押さない */
const fresh = (doc: Document, stages: RegStage[], blockUnreadable = false): RegistrationPage => {
  const p = parseRegistration(doc);
  if (!stages.includes(p.stage)) throw new NoticeError(STAGE_CHANGED);
  if (blockUnreadable && hasUnknownCourse(p)) throw new NoticeError(UNREADABLE_MESSAGE);
  return p;
};

/** ref の要素の文字が label と同じか確かめてから、押す手順にする */
const clickLabeled = (doc: Document, ref: string, label: string): DriveStep => {
  const el = resolveRef(doc, need(ref, `「${label}」ボタン`));
  if (squash(el?.textContent) !== label) throw new NoticeError(`押そうとしたボタンが「${label}」ではありませんでした。元の画面で確かめてください`);
  return click(ref);
};

/** 追加の小窓の候補。開いていなければ何も押さない */
const openedDialog = (doc: Document): RegCandidates => {
  const c = parseRegCandidates(doc);
  if (!c) throw new NoticeError(STAGE_CHANGED);
  return c;
};

/** ✕ は文字が無いので、追加の小窓の中にあるかで確かめる */
const closeStep = (doc: Document, closeRef: string): DriveStep => {
  if (!doc.getElementById(DIALOG_ID)?.contains(resolveRef(doc, need(closeRef, "閉じるボタン")))) throw new NoticeError(STAGE_CHANGED);
  return click(closeRef);
};

/** 押したあとの元のページを別に読み直し、ok でなければ message で止める */
const verify = async (core: Core, ok: (p: RegistrationPage) => boolean, message: string) => {
  if (!ok(await readRegistration(core))) throw new NoticeError(message);
};

/** 画面下のボタン 1 つを押す */
const press = (core: Core, stages: RegStage[], ref: (refs: RegistrationPage["refs"]) => string, label: string, blockUnreadable = false) =>
  core.runLive(async (live) => {
    const p = fresh(live.doc, stages, blockUnreadable);
    await live.drive([clickLabeled(live.doc, ref(p.refs), label)]);
  });

export const next = (core: Core) => press(core, ["notice"], (r) => r.next, "次へ");

/**
 * 最終確認へ進み、画面の変更内容と元のページが同じで(「見込判定へ」があれば)見込判定まで続けて進む。どちらも申請はしない。
 * readded は消してから入れ直した授業のコード。保存前のページでは追加に見え、保存すると元に戻る
 */
export const toFinalCheck = async (core: Core, expected: RegDraft, readded: string[] = []): Promise<void> => {
  await core.runLive(async (live) => {
    const p = fresh(live.doc, ["select"], true);
    // 保存前に削除した授業は選択の段階のページから消えているので、押す前に比べられるのは追加だけ
    if (!sameDraft({ ...draftCodes(p), removed: [] }, { added: [...expected.added, ...readded].sort(), removed: [] })) throw new NoticeError(DRAFT_DIFFERS);
    await live.drive([clickLabeled(live.doc, p.refs.finalCheck, "最終確認へ")]);
  });
  const p = await readRegistration(core);
  if (p.stage !== "confirm" && p.stage !== "judge") throw new NoticeError(p.message || "最終確認へ進めませんでした");
  if (!sameDraft(draftCodes(p), expected)) throw new NoticeError("元のページの変更内容が画面と違うため、確認の画面で止めました(まだ申請されていません)。内容を確かめ直してください");
  if (p.stage === "confirm" && p.refs.toJudge) await toJudge(core);
};
export const toJudge = (core: Core) => press(core, ["confirm"], (r) => r.toJudge, "見込判定へ", true);
export const back = (core: Core) => press(core, ["confirm", "judge"], (r) => r.back, "授業の選択へ戻る");
/** ページ内の確認は画面が先に出す。確認つきの通信は vdrive が data-pfconfirmcommand から送る */
export const resetRegistration = async (core: Core) => {
  await press(core, ["select"], (r) => r.reset, "操作リセットする");
  await verify(core, (p) => { const d = draftCodes(p); return !d.added.length && !d.removed.length; }, "取り消せたか確かめられませんでした。元の画面で確かめてください");
};

/** 元のページで同じ授業(コードと科目名)を探し、その削除ボタンを押す。画面が持っていた ref は使わない */
export const removeCourse = async (core: Core, course: RegCourse) => {
  await core.runLive(async (live) => {
    const target = coursesOf(fresh(live.doc, ["select"], true)).find((c) => sameCourse(c, course) && c.removeRef);
    if (!target) throw new NoticeError("削除しようとした授業が元のページで見つかりません");
    await live.drive([clickLabeled(live.doc, target.removeRef, "削除")]);
  });
  await verify(
    core,
    (p) => { const c = coursesOf(p).find((x) => sameCourse(x, course)); return !c || c.status === "removing"; },
    "削除できたか確かめられませんでした。元の画面で確かめてください",
  );
};

/** 授業のシラバスのボタンで同じ画面に開く小窓を読み、元の ✕ と同じ通信で閉じる */
export const readCourseSyllabus = (core: Core, syllabusRef: string): Promise<SyllabusDetail> =>
  core.runLive(async (live) => {
    await live.drive([click(need(syllabusRef, "シラバスのボタン"))]);
    const detail = need(parseSyllabusDetail(live.doc), "シラバスの小窓");
    // 閉じるのに失敗しても読んだ詳細は返す
    await live.drive([click(detail.closeRef)]).catch(() => undefined);
    return detail;
  });

/** コマの「追加」で小窓を開き、候補を読む。ref は画面から受け取らず、元のページのコマから探し直す */
export const openAdd = (core: Core, target: RegAddTarget): Promise<Pick<RegCandidates, "title" | "list">> =>
  core.runLive(async (live) => {
    const p = fresh(live.doc, ["select"], true);
    const addRef = target === "irregular" ? p.irregularAddRef : p.slots.find((s) => s.day === target.day && s.period === target.period)?.addRef;
    await live.drive([clickLabeled(live.doc, addRef ?? "", "追加")]);
    const { title, list } = need(parseRegCandidates(live.doc), "追加の小窓");
    return { title, list };
  });

/** checked は授業コード → 入れたい状態。今と違う授業の枠だけ押して「確定」(小窓は閉じる)。title は開いたコマの小窓か確かめる */
export const chooseCandidates = async (core: Core, title: string, checked: Record<string, boolean>): Promise<void> => {
  const flipped = await core.runLive(async (live) => {
    const c = openedDialog(live.doc);
    if (c.title !== title) throw new NoticeError("開いている追加の小窓が、選んだコマのものではありません。元の画面で確かめてください");
    // 変更不可(鍵)の授業の枠は押さない(画面で選べなくしてあるが、念のためここでも守る)
    const flips = c.list.filter((r) => r.boxRef && r.status !== "locked" && (checked[r.code] ?? r.checked) !== r.checked);
    await live.drive([...flips.map((r) => click(r.boxRef)), clickLabeled(live.doc, c.confirmRef, "確定")]);
    return flips.map((r) => ({ code: r.code, on: !r.checked }));
  });
  await verify(
    core,
    (p) => {
      const codes = new Set(coursesOf(p).map((c) => c.code));
      return flipped.every((f) => codes.has(f.code) === f.on);
    },
    "追加できたか確かめられませんでした。元の画面で確かめてください",
  );
};

export const cancelAdd = (core: Core): Promise<void> =>
  core.runLive(async (live) => {
    await live.drive([closeStep(live.doc, openedDialog(live.doc).closeRef)]);
  });

/** 画面が見せた変更内容(expected)と元のページが同じときだけ、「確認メールを配信しない」を noMail に合わせてから提出する。提出は 1 回きりで、やり直さない */
export const submitRegistration = async (core: Core, noMail: boolean, expected: RegDraft): Promise<void> => {
  await core.runLive(async (live) => {
    const p = fresh(live.doc, ["judge"], true);
    // 突き合わせられない(授業が載っていない)ときも違うものとして止める
    if (!sameDraft(draftCodes(p), expected)) {
      throw new NoticeError("提出しようとした内容が元のページと違うため、提出を止めました。内容を確かめ直してください");
    }
    const submit = clickLabeled(live.doc, p.refs.submit, "提出");
    const now = !!resolveRef(live.doc, p.noMailRef)?.classList.contains("ui-state-active");
    await live.drive(now === noMail ? [submit] : [click(need(p.noMailRef, "「確認メールを配信しない」のチェック")), submit]);
  });
  await verify(core, (p) => p.stage === "done", "提出が完了したか確かめられませんでした。元の画面で確かめてください。もう一度提出しないでください");
};
