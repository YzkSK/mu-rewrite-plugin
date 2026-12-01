import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import type { MuscatClient } from "@/muscat/api/client";
import type { Attendance } from "@/muscat/api/types";
import { Button } from "@/ui/Button";
import { BusyOverlay } from "@/ui/BusyOverlay";
import { ErrorNotice } from "@/ui/ErrorNotice";
import { PageLoading } from "@/ui/PageLoading";
import { errorToast } from "@/ui/Toast";
import { errorMessage } from "../errorMessage";
import { CourseDrawer } from "../course/CourseDrawer";
import type { CourseKey } from "../course/useCourse";
import { TimetableGrid } from "./TimetableGrid";
import { currentTermFrom, currentYearTerm, periodOf, todayOf } from "./period";
import { useTimetable, type TimetableState } from "./useTimetable";

type Props = { client: MuscatClient; doc: Document; year: number; term?: number; now?: Date; initial?: TimetableState };

export function TimetableScreen({ client, doc, year, term: term0, now: now0, initial }: Props) {
  // 開いたままでも今日・今の時限が進むように、1 分ごとに時刻を取り直す
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    if (now0) return;
    const id = setInterval(() => setClock(new Date()), 60_000);
    return () => clearInterval(id);
  }, [now0]);
  const now = now0 ?? clock;
  // 自分で選ぶまでは今の学期に付いていく(開いたまま学期の境目を越えても)
  const [picked, setTerm] = useState<number | null>(term0 ?? null);
  const [course, setCourse] = useState<CourseKey | null>(null);
  const { status, timetable, error, blocked = [], setYear, retry } = useTimetable(client, year, initial);
  // サーバーの今の学期。通信は直列なので時間割の後に呼び、取れなければ月の近似のまま
  const [attendance, setAttendance] = useState<Attendance | null>(null);
  const [termSettled, setTermSettled] = useState(false); // 決まる前に描くと、月の近似の学期から切り替わるのが見える
  useEffect(() => {
    let alive = true;
    client
      .getAttendance()
      .then((a) => alive && setAttendance(a), () => {})
      .finally(() => alive && setTermSettled(true));
    return () => { alive = false; };
  }, [client]);
  const cur = (attendance && currentTermFrom(attendance, now)) ?? currentYearTerm(now);
  const moving = status === "loading";
  const [dir, setDir] = useState<-1 | 1 | 0>(0); // どちらのボタンを押したか(スピナーを出す側)。初回読み込みはどちらでもない
  const go = (d: -1 | 1) => {
    setDir(d);
    setYear(shownYear + d);
  };
  const shownYear = timetable?.year ?? year;
  const term = picked ?? (!termSettled ? null : shownYear === cur.year ? cur.term : 1);
  const noPrev = blocked.includes(shownYear - 1);
  const noNext = blocked.includes(shownYear + 1);
  const t = timetable?.terms.find((x) => x.term === term);
  const entries = t?.entries ?? [];
  const irregular = t?.irregular ?? [];
  // 合計単位が読めなかったときは、授業(コマは code で重複除去)+ 不定期の単位から数える
  const credits =
    t?.credits ?? [...new Map(entries.map((e) => [e.code, e.credits])).values(), ...irregular.map((r) => r.credits)].reduce((a, b) => a + b, 0);
  const isCurrent = shownYear === cur.year && term === cur.term;

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2 max-[767px]:[&>button]:size-9 max-[767px]:[&>button]:p-0">
          <Button variant="ghost" label="前の年度" loading={moving && dir === -1} disabled={moving || noPrev} onClick={() => go(-1)}><IconChevronLeft size={18} /></Button>
          <span className="font-bold">{shownYear}年度</span>
          <Button variant="ghost" label="次の年度" loading={moving && dir === 1} disabled={moving || noNext} onClick={() => go(1)}><IconChevronRight size={18} /></Button>
        </div>
        {/* 狭い画面は全幅等分の下線タブ */}
        <div role="tablist" className="flex overflow-hidden rounded-[4px] border border-input max-[767px]:w-full max-[767px]:rounded-none max-[767px]:border-0 max-[767px]:border-b">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              role="tab"
              aria-selected={n === term}
              onClick={() => setTerm(n)}
              className={`h-[30px] cursor-pointer border-0 px-3 text-sm max-[767px]:h-10 max-[767px]:flex-1 max-[767px]:border-l-0 ${
                n === term ? "bg-primary text-primary-foreground max-[767px]:bg-card max-[767px]:font-bold max-[767px]:text-primary max-[767px]:shadow-[inset_0_-2px_0_var(--color-primary)]" : "bg-card text-foreground"
              } ${n > 1 ? "border-l border-input" : ""}`}
            >
              {`${n}学期`}
            </button>
          ))}
        </div>
        <span className="text-sm text-muted-foreground">{`合計 ${credits.toFixed(1)} 単位`}</span>
        {(noPrev || noNext) && <span className="text-sm text-muted-foreground">{noPrev ? "これより前の年度はありません" : "これより後の年度はありません"}</span>}
      </div>
      {status === "error" && <ErrorNotice title="時間割を読み込めませんでした" message={error ?? ""} onRetry={retry} />}
      {(status !== "error" || timetable) && ( // 読み直しに失敗しても、前の時間割は残す
        <BusyOverlay busy={moving && !!timetable}>
          {(status === "loading" && !timetable) || (!termSettled && picked === null) ? (
            <PageLoading />
          ) : (
            <TimetableGrid
              // 学期・年度を替えたら曜日のタブも選び直す
              key={`${shownYear}-${term}`}
              entries={entries}
              irregular={irregular}
              today={isCurrent ? todayOf(now) : null}
              period={isCurrent && todayOf(now) ? periodOf(now) : null}
              onOpen={setCourse}
            />
          )}
        </BusyOverlay>
      )}
      {course && (
        <CourseDrawer
          key={course.title + course.code}
          client={client}
          course={course}
          onClose={() => setCourse(null)}
          onNav={(label) => {
            setCourse(null);
            void client.navigate(label).catch((e) => { const m = errorMessage(e); if (m) errorToast("画面を開けませんでした", m); });
          }}
        />
      )}
    </div>
  );
}
