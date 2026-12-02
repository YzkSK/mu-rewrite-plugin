import { expect, test } from "bun:test";
import type { Attendance, Timetable } from "./api/types";
import { serveSlotsInTab, slotsReply } from "./slotsInTab";

const timetable = { year: 2026, terms: [] } as Timetable;
const attendance = { termKey: "2026-3", courses: [{ sessions: [{ date: "2026-10-05" }] }, { sessions: [{ date: "2026-10-12" }] }] } as unknown as Attendance;

test("slotsReply: 時間割と出席確認の日付を返す", async () => {
  const r = await slotsReply({ getTimetable: async () => timetable, getAttendance: async () => attendance });
  expect(r).toEqual({ timetable, attendance: { termKey: "2026-3", dates: ["2026-10-05", "2026-10-12"] } });
});

test("slotsReply: 出席確認の失敗は時間割だけ、時間割の失敗は error", async () => {
  const fail = async () => { throw new Error("x"); };
  expect(await slotsReply({ getTimetable: async () => timetable, getAttendance: fail })).toEqual({ timetable });
  expect(await slotsReply({ getTimetable: fail, getAttendance: async () => attendance })).toEqual({ error: "x" });
});

test("serveSlotsInTab: chrome が無くても落ちない", () => {
  expect(() => serveSlotsInTab({} as never)).not.toThrow();
});
