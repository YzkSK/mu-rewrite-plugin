import { useRef, useState } from "react";
import type { SyllabusDetail, RegCourse } from "@/muscat/api/types";
import { Button } from "@/ui/Button";
import { errorMessage } from "../errorMessage";
import { SyllabusPane } from "../course/CourseDrawer";
import { RegMark } from "./RegCard";
import { RegSheet } from "./RegSheet";

type Props = {
  course: RegCourse;
  /** ページの一文。status が error のときの理由として出す */
  message: string;
  busy: boolean;
  /** 状態を読めない授業が元のページにあるとき、削除を止める */
  blocked: boolean;
  /** シラバスの小窓を読んで閉じる。画面は動かない */
  readSyllabus: () => Promise<SyllabusDetail>;
  onRemove: () => void;
  onClose: () => void;
};

type SyllabusState = Parameters<typeof SyllabusPane>[0]["state"];

/** 授業 1 件の詳細。シラバスと、削除(追加予定なら追加の取り消し) */
export function RegCourseDrawer({ course, message, busy, blocked, readSyllabus, onRemove, onClose }: Props) {
  const [syl, setSyl] = useState<SyllabusState | null>(null);
  const run = useRef(0);
  // 連打や「戻る」のあとに、古い読み込みの結果で上書きしないよう連番で守る
  const openSyllabus = () => {
    const n = ++run.current;
    setSyl({ status: "loading" });
    readSyllabus().then(
      (detail) => n === run.current && setSyl({ status: "ready", detail }),
      (e) => n === run.current && setSyl({ status: "error", error: errorMessage(e) }),
    );
  };
  const rows = [["教員", course.teacher], ["教室", course.room], ["単位", course.credits], ["コード", course.code]].filter(([, v]) => v);
  return (
    <RegSheet
      title={course.name}
      onClose={onClose}
      footer={
        syl ? null : (
          <div className="flex flex-col gap-2">
            <Button variant="secondary" disabled={busy || !course.syllabusRef} onClick={openSyllabus}>シラバスを見る</Button>
            {course.removeRef && <Button variant="danger" disabled={busy || blocked} onClick={onRemove}>{course.status === "selected" ? "追加を取り消す" : "この授業を削除する"}</Button>}
          </div>
        )
      }
    >
      {syl ? (
        <SyllabusPane state={syl} onBack={() => { run.current++; setSyl(null); }} onRetry={openSyllabus} />
      ) : (
        <>
      <div className="flex flex-wrap items-center gap-1.5">
        <RegMark status={course.status} />
        {course.signs.map((s) => <span key={s} className="rounded-[2px] border border-input bg-muted px-1.5 text-[11px] leading-[18px] text-muted-foreground">{s}</span>)}
      </div>
      {course.status === "error" && message && <p role="alert" className="m-0 rounded-[4px] border border-error p-2.5 text-[13px] leading-[1.6]">{message}</p>}
      <dl className="m-0 grid grid-cols-[3.5rem_1fr] gap-x-3 gap-y-1">
        {rows.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-xs leading-5 text-muted-foreground">{name}</dt>
            <dd className="m-0 text-sm">{value}</dd>
          </div>
        ))}
      </dl>
        </>
      )}
    </RegSheet>
  );
}
