import type { RegCourse, RegistrationPage } from "./types";

export type RegChanges = { added: RegCourse[]; removed: RegCourse[] };
/** 変更内容を授業コードだけで表したもの(並びはコード順)。画面が見せた内容と元のページの内容を突き合わせる */
export type RegDraft = { added: string[]; removed: string[] };

/** 状態が読めない授業があるときに、操作を止める理由として見せる文 */
export const UNREADABLE_MESSAGE = "状態を読み取れない授業があるため、操作を止めました。元の画面で操作してください";

const keyOf = (c: RegCourse) => `${c.code}\n${c.name}`;

/** 時間割と不定期科目の授業をそのまま全部(続きのコマの同じ授業も別々に) */
const allCourses = (p: RegistrationPage): RegCourse[] => [...p.slots.flatMap((s) => s.courses), ...p.irregular];

/** 時間割と不定期科目の授業を 1 件ずつ(続きのコマ・同じ授業は 1 つにまとめる) */
export const coursesOf = (p: RegistrationPage): RegCourse[] => [...new Map(allCourses(p).map((c) => [keyOf(c), c])).values()];

/** 同じ授業か(コードと科目名が同じ) */
export const sameCourse = (a: RegCourse, b: RegCourse) => keyOf(a) === keyOf(b);

export const hasUnknownCourse = (p: RegistrationPage) => allCourses(p).some((c) => c.status === "unknown");

/**
 * 追加 = 今 selected・pending(保存した追加の下書き)の授業。
 * 削除 = 今 removing(保存した削除の下書き)の授業と、最初にあって今は無い授業。
 * 最初の読みが無い(画面を開き直した)ときは、保存前の削除は知りようがない
 */
const adding = (c: RegCourse) => c.status === "selected" || c.status === "pending";

/** 最初からあった(登録済みなどの)授業を、消してから入れ直したもの。保存すると元に戻るので変更ではない */
export const readdedOf = (first: RegCourse[] | null, now: RegCourse[]): RegCourse[] => {
  const kept = new Set((first ?? []).filter((c) => !adding(c)).map(keyOf));
  return now.filter((c) => adding(c) && kept.has(keyOf(c)));
};

export const diffCourses = (first: RegCourse[] | null, now: RegCourse[]): RegChanges => {
  const nowKeys = new Set(now.map(keyOf));
  const readded = new Set(readdedOf(first, now).map(keyOf));
  return {
    added: now.filter((c) => adding(c) && !readded.has(keyOf(c))),
    removed: [
      ...now.filter((c) => c.status === "removing"),
      // 最初から追加予定だった授業は、消えても「削除」ではない
      ...(first ?? []).filter((c) => !adding(c) && !nowKeys.has(keyOf(c))),
    ],
  };
};

const codesOf = (cs: RegCourse[]) => cs.map((c) => c.code).sort();

export const draftOf = (changes: RegChanges): RegDraft => ({ added: codesOf(changes.added), removed: codesOf(changes.removed) });

/** 元のページに今ある下書き(追加予定と削除予定)の授業コード */
export const draftCodes = (p: RegistrationPage): RegDraft => draftOf(diffCourses(null, coursesOf(p)));

export const sameDraft = (a: RegDraft, b: RegDraft) => JSON.stringify(a) === JSON.stringify(b);
