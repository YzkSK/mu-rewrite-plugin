import { useState } from "react";
import type { RegSlot } from "@/muscat/api/types";
import { DAYS, START, todayOf } from "../timetable/period";
import { RegCard } from "./RegCard";
import { mergeSlots, type RegBlock } from "./mergeSlots";

/** 同じ曜日で時限が重なる授業は、曜日の中で横に並べる(lane は並ぶ順番) */
function layout(blocks: RegBlock[]) {
  const placed: (RegBlock & { lane: number })[] = [];
  for (const b of blocks) {
    const taken = placed.filter((o) => o.day === b.day && o.start <= b.end && b.start <= o.end).map((o) => o.lane);
    let lane = 0;
    while (taken.includes(lane)) lane++;
    placed.push({ ...b, lane });
  }
  const lanes = DAYS.map((_, d) => Math.max(1, ...placed.filter((b) => b.day === d).map((b) => b.lane + 1)));
  // 曜日ごとの先頭の列(1 列目は時限)
  const first = lanes.map((_, d) => 2 + lanes.slice(0, d).reduce((a, n) => a + n, 0));
  return { placed, lanes, first };
}

function Table({ blocks, periods }: { blocks: RegBlock[]; periods: number[] }) {
  const { placed, lanes, first } = layout(blocks);
  const rowOf = (p: number) => periods.indexOf(p) + 2; // 1 行目は曜日の見出し
  return (
    <div className="overflow-x-auto max-[767px]:hidden">
      <div
        className="grid min-w-[740px]"
        style={{
          gridTemplateColumns: `52px ${lanes.map((n) => `repeat(${n}, minmax(112px, 1fr))`).join(" ")}`,
          gridTemplateRows: `34px repeat(${periods.length}, minmax(92px, auto))`,
        }}
      >
        <div className="border-b border-border bg-muted" style={{ gridRow: 1, gridColumn: 1 }} />
        {DAYS.map((d, i) => (
          <div key={d} className="grid place-items-center border-b border-l border-border bg-muted text-[12.5px] font-semibold" style={{ gridRow: 1, gridColumn: `${first[i]} / span ${lanes[i]}` }}>
            {d}
          </div>
        ))}
        {periods.map((p) => (
          <div key={p} className="flex flex-col items-center justify-center border-b border-border/60 leading-tight" style={{ gridRow: rowOf(p), gridColumn: 1 }}>
            <b className="text-[13px]">{`${p}限`}</b>
            <span className="text-[10.5px] text-muted-foreground">{START[p - 1]}</span>
          </div>
        ))}
        {periods.flatMap((p) =>
          DAYS.map((d, i) => <div key={`${p}${d}`} className="border-b border-l border-border/60" style={{ gridRow: rowOf(p), gridColumn: `${first[i]} / span ${lanes[i]}` }} />),
        )}
        {placed.map((b) => (
          <RegCard
            key={`${b.day}-${b.start}-${b.lane}`}
            course={b.course}
            className="z-[1] m-1"
            style={{ gridRow: `${rowOf(b.start)} / ${rowOf(b.end) + 1}`, gridColumn: first[b.day]! + b.lane }}
          />
        ))}
      </div>
    </div>
  );
}

/** 狭い画面は曜日のタブ + 時限ごとの一覧 */
function DayList({ blocks, periods }: { blocks: RegBlock[]; periods: number[] }) {
  // 自分で選ぶまでは今日の曜日(日曜は月曜)
  const [picked, setDay] = useState<number | null>(null);
  const day = picked ?? Math.max(0, DAYS.indexOf(todayOf(new Date()) ?? "月"));
  const mine = blocks.filter((b) => b.day === day);
  // 続きの時限は、始まりの行にまとめて出す
  const rows = periods.filter((p) => mine.some((b) => b.start === p) || !mine.some((b) => b.start < p && p <= b.end));
  return (
    <div className="flex flex-col min-[768px]:hidden">
      <div role="tablist" className="grid grid-cols-6 border-b border-border">
        {DAYS.map((d, i) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={i === day}
            onClick={() => setDay(i)}
            className={`h-11 cursor-pointer border-0 bg-transparent text-sm ${i === day ? "font-bold text-primary shadow-[inset_0_-3px_0_var(--primary)]" : "text-foreground"}`}
          >
            {d}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2 p-3">
        {rows.map((p) => {
          const here = mine.filter((b) => b.start === p);
          const end = Math.max(p, ...here.map((b) => b.end));
          return (
            <div key={p} className="grid grid-cols-[44px_minmax(0,1fr)] items-start gap-2.5">
              <span className="flex flex-col pt-2 leading-tight">
                <b className="text-[13px]">{end > p ? `${p}・${end}限` : `${p}限`}</b>
                <span className="text-[11px] text-muted-foreground">{START[p - 1]}</span>
              </span>
              <div className="flex flex-col gap-1.5">
                {here.length ? here.map((b) => <RegCard key={b.course.code + b.course.name} course={b.course} />) : <div className="h-9 rounded-[4px] border border-dashed border-input" />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RegGrid({ slots }: { slots: RegSlot[] }) {
  const blocks = mergeSlots(slots);
  const periods = [...new Set(slots.map((s) => s.period))].sort((a, b) => a - b);
  return (
    <>
      <Table blocks={blocks} periods={periods} />
      <DayList blocks={blocks} periods={periods} />
    </>
  );
}
