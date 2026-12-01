import type { TermHint } from "@/lms/muscatSlots";
import type { Timetable } from "./api/types";
import type { MuscatClient } from "./api/client";

export const SLOTS_IN_TAB = "mu-muscat-slots-in-tab";
export type SlotsReply = { timetable: Timetable; attendance?: TermHint } | { error: string };

/** 前面の MUSCAT タブの client で時間割と出席確認を読む。出席確認が読めなくても時間割だけは返す */
export async function slotsReply(client: Pick<MuscatClient, "getTimetable" | "getAttendance">): Promise<SlotsReply> {
  let timetable: Timetable;
  try {
    timetable = await client.getTimetable();
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  try {
    const a = await client.getAttendance();
    return { timetable, attendance: { termKey: a.termKey, dates: a.courses.flatMap((c) => c.sessions.map((s) => s.date)) } };
  } catch {
    return { timetable };
  }
}

type Runtime = { onMessage: { addListener(cb: (msg: unknown, sender: unknown, reply: (r: SlotsReply) => void) => boolean | void): void } };
let current: MuscatClient | null = null;
let installed = false;

/** 最新の client を覚え、背景からの依頼(時間割を読んで)に答える。リスナーは 1 回だけ登録する */
export function serveSlotsInTab(client: MuscatClient): void {
  current = client;
  if (installed) return;
  const rt = (globalThis as { chrome?: { runtime?: Runtime } }).chrome?.runtime;
  if (!rt?.onMessage) return; // 拡張の外(テスト)
  installed = true;
  rt.onMessage.addListener((msg, _sender, reply) => {
    if ((msg as { type?: string } | null)?.type !== SLOTS_IN_TAB || !current) return;
    void slotsReply(current).then(reply);
    return true;
  });
}
