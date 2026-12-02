import type { RegCourse, RegSlot } from "@/muscat/api/types";

export type RegBlock = { day: number; start: number; end: number; course: RegCourse };

/** 同じ曜日で続く時限の同じ授業(code・科目名・状態が同じ)を 1 つにする。同じコマの別の授業は別のブロック */
export function mergeSlots(slots: RegSlot[]): RegBlock[] {
  const blocks: RegBlock[] = [];
  const ordered = [...slots].sort((a, b) => a.day - b.day || a.period - b.period);
  for (const { day, period, courses } of ordered) {
    for (const course of courses) {
      const prev = blocks.find(
        (b) => b.day === day && b.end === period - 1 && b.course.code === course.code && b.course.name === course.name && b.course.status === course.status,
      );
      if (prev) prev.end = period;
      else blocks.push({ day, start: period, end: period, course });
    }
  }
  return blocks;
}
