import { useEffect, useState } from "react";
import { currentTermFrom } from "@/muscat/screens/timetable/period";
import { termOfMonth } from "./courses";
import { getSlots, type TermHint } from "./muscatSlots";

/** MUSCAT の出席確認から学期が出せればそれ、出せなければ月からの推定 */
export function termFor(hint: TermHint | undefined, now: Date): number {
  const t = hint && currentTermFrom({ termKey: hint.termKey, courses: [{ sessions: hint.dates.map((date) => ({ date })) }] }, now);
  return t?.term ?? termOfMonth(now.getMonth() + 1);
}

/** 今の学期(1〜4)。MUSCAT の取得が終わるまでは null。skipWait(テスト用)なら取らず月からの推定 */
export function useTerm(now: Date, skipWait: boolean): number | null {
  const [hint, setHint] = useState<TermHint | undefined | null>(skipWait ? undefined : null);
  useEffect(() => {
    if (!skipWait) void getSlots().then((r) => setHint(r?.term));
  }, [skipWait]);
  return hint === null ? null : termFor(hint, now);
}
