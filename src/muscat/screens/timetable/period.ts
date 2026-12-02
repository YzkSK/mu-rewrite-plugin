import type { Day } from "@/muscat/api/types";

export const DAYS: Day[] = ["月", "火", "水", "木", "金", "土"];
export const PERIODS = [1, 2, 3, 4, 5, 6, 7];
export const START = ["8:50", "10:40", "13:10", "15:00", "16:50", "18:40", "20:20"];
export const END = ["10:30", "12:20", "14:50", "16:40", "18:30", "20:20", "22:00"];

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h! * 60 + m!;
};

export type YearTerm = { year: number; term: 1 | 2 | 3 | 4 };

/** 出席確認の年度学期の値("2026|03")を読む。形が違えば null */
export function parseTermKey(key: string): YearTerm | null {
  const m = /^(\d{4})\|0([1-4])$/.exec(key);
  return m ? { year: Number(m[1]), term: Number(m[2]) as YearTerm["term"] } : null;
}

/**
 * サーバーの今の学期。出席確認の初期選択は授業が終わっても進まないので、
 * その学期の授業日がすべて今日より前なら次の学期(4 学期の次は翌年度 1 学期)にする。授業日が無ければ進めない
 */
export function currentTermFrom(
  a: { termKey: string; courses: { sessions: { date: string }[] }[] },
  now: Date,
): YearTerm | null {
  const t = parseTermKey(a.termKey);
  if (!t) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const times = a.courses
    .flatMap((c) => c.sessions)
    .flatMap((s) => {
      const m = /^(\d{2})\/(\d{2})$/.exec(s.date);
      if (!m) return []; // 空文字など
      const month = Number(m[1]);
      // 年は年度から決める(1〜3 月は翌年)
      return [new Date(month <= 3 ? t.year + 1 : t.year, month - 1, Number(m[2])).getTime()];
    });
  if (times.length === 0 || today <= Math.max(...times)) return t;
  return t.term === 4 ? { year: t.year + 1, term: 1 } : { year: t.year, term: (t.term + 1) as YearTerm["term"] };
}

/** 年度は 4 月始まり(1〜3 月は前年)。サーバーの学期(parseTermKey)が取れないときの予備で、学期は月で決める */
export function currentYearTerm(now: Date): YearTerm {
  const m = now.getMonth() + 1;
  const year = m >= 4 ? now.getFullYear() : now.getFullYear() - 1;
  // shortcut: 学期の境目は月で近似。サーバーの学期が取れた画面では使われない
  const term = m <= 3 ? 4 : m <= 5 ? 1 : m <= 8 ? 2 : m <= 11 ? 3 : 4; // 旧版(extension/muscat.js)と同じ区切り
  return { year, term };
}

/** 日曜は null */
export const todayOf = (now: Date): Day | null => DAYS[now.getDay() - 1] ?? null;

/** 授業時間の外(休み時間・夜遅く)は null */
export function periodOf(now: Date): number | null {
  const min = now.getHours() * 60 + now.getMinutes();
  const i = PERIODS.findIndex((_, k) => min >= toMin(START[k]!) && min < toMin(END[k]!));
  return i < 0 ? null : i + 1;
}
