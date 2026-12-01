import type { RegCourse, RegistrationPage } from "@/muscat/api/types";

export type RegChanges = { added: RegCourse[]; removed: RegCourse[] };

const keyOf = (c: RegCourse) => `${c.code}\n${c.name}`;

/** 時間割と不定期科目の授業を 1 件ずつ(続きのコマ・同じ授業は 1 つにまとめる) */
export const coursesOf = (p: RegistrationPage): RegCourse[] =>
  [...new Map([...p.slots.flatMap((s) => s.courses), ...p.irregular].map((c) => [keyOf(c), c])).values()];

/**
 * 追加 = 今 selected・pending(保存した追加の下書き)の授業。
 * 削除 = 今 removing(保存した削除の下書き)の授業と、最初にあって今は無い授業。
 * 最初の読みが無い(画面を開き直した)ときは、保存前の削除は知りようがない
 */
export const diffCourses = (first: RegCourse[] | null, now: RegCourse[]): RegChanges => {
  const nowKeys = new Set(now.map(keyOf));
  const adding = (c: RegCourse) => c.status === "selected" || c.status === "pending";
  return {
    added: now.filter(adding),
    removed: [
      ...now.filter((c) => c.status === "removing"),
      // 最初から追加予定だった授業は、消えても「削除」ではない
      ...(first ?? []).filter((c) => !adding(c) && !nowKeys.has(keyOf(c))),
    ],
  };
};
