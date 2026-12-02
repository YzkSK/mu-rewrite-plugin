import type { ReactNode } from "react";
import { sameCourse, type RegChanges } from "@/muscat/api/registrationChanges";
import type { RegCourse, RegistrationPage } from "@/muscat/api/types";
import { DAYS } from "../timetable/period";

const TAG = "rounded-[2px] px-1.5 text-[11px] font-bold leading-[18px]";

/** 授業のコマ(「火 1・2限」)。先に見つかったページの時間割から探し、どこにも無ければ不定期 */
export const coursePlace = (pages: (RegistrationPage | null | undefined)[], c: RegCourse): string => {
  for (const p of pages) {
    const slots = p?.slots.filter((s) => s.courses.some((x) => sameCourse(x, c))) ?? [];
    // 曜日ごとに時限をまとめる(月 1限・木 2限 のような授業もある)
    const days = [...new Set(slots.map((s) => s.day))].sort((a, b) => a - b);
    const periodsOn = (d: number) => slots.filter((s) => s.day === d).map((s) => s.period).sort((a, b) => a - b).join("・");
    if (days.length) return days.map((d) => `${DAYS[d]} ${periodsOn(d)}限`).join("、");
  }
  return "不定期";
};

/** 「今回の変更」。右にコマと単位。変更が無ければ emptyText を出す(無ければ何も出さない) */
export function RegChangesList({ changes, placeOf, emptyText }: { changes: RegChanges; placeOf: (c: RegCourse) => string; emptyText?: string }) {
  const empty = !changes.added.length && !changes.removed.length;
  if (empty && !emptyText) return null;
  const row = (c: RegCourse, tag: ReactNode, key: string) => (
    <li key={key} className="flex items-center gap-2">
      {tag}
      <span className="min-w-0 flex-1">{c.name}</span>
      <span className="shrink-0 text-[12px] text-muted-foreground">{placeOf(c)}{c.credits && ` · ${c.credits} 単位`}</span>
    </li>
  );
  return (
    <section className="rounded-[4px] border border-border bg-card">
      <h2 className="m-0 border-b border-border bg-muted px-3.5 py-2 text-[12.5px] font-bold">今回の変更</h2>
      {empty ? (
        <p className="m-0 px-3.5 py-2.5 text-[13px] text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 px-3.5 py-2.5 text-[13px]">
          {changes.added.map((c) => row(c, <span className={`${TAG} bg-primary text-primary-foreground`}>追加</span>, `a${c.code}${c.name}`))}
          {changes.removed.map((c) => row(c, <span className={`${TAG} border border-input bg-muted text-muted-foreground`}>削除</span>, `r${c.code}${c.name}`))}
        </ul>
      )}
    </section>
  );
}
