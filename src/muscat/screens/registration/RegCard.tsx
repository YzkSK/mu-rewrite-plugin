import { IconLock } from "@tabler/icons-react";
import type { CSSProperties } from "react";
import type { RegCourse, RegStatus } from "@/muscat/api/types";

const TAG = "rounded-[2px] px-1.5 text-[11px] font-bold leading-[18px]";
const ADD = { box: "border-primary bg-accent", tag: { text: "追加", look: "bg-primary text-primary-foreground" } };

/** 状態ごとの見た目。registered は札なし、locked は札の代わりに鍵 */
const LOOK: Record<RegStatus, { box: string; tag?: { text: string; look: string } }> = {
  registered: { box: "border-input bg-card" },
  locked: { box: "border-border bg-muted" },
  selected: ADD,
  pending: ADD,
  removing: { box: "border-input bg-muted", tag: { text: "削除", look: "border border-input bg-card text-muted-foreground" } },
  error: { box: "border-error bg-card", tag: { text: "エラー", look: "bg-error text-error-foreground" } },
  unknown: { box: "border-input bg-card", tag: { text: "?", look: "border border-input bg-muted text-muted-foreground" } },
};

/** カード上の札(追加・削除・エラー・?)か、変更不可の鍵。登録済は何も出さない */
export function RegMark({ status }: { status: RegStatus }) {
  if (status === "locked") return <IconLock size={13} role="img" aria-label="変更不可" className="text-muted-foreground" />;
  const tag = LOOK[status].tag;
  return tag ? <span className={`${TAG} ${tag.look}`} title={status === "unknown" ? "状態を読み取れませんでした" : undefined}>{tag.text}</span> : null;
}

type CardProps = { course: RegCourse; className?: string; style?: CSSProperties; onClick?: () => void; disabled?: boolean };

/** 授業 1 件のカード。札・科目名・「教員 · 教室」だけ。onClick があれば押せる(詳細を開く) */
export function RegCard({ course, className = "", style, onClick, disabled }: CardProps) {
  const sub = [course.teacher, course.room].filter(Boolean).join(" · ");
  const look = `flex min-w-0 flex-col items-start gap-0.5 rounded-[4px] border px-2 py-1.5 text-left ${LOOK[course.status].box} ${className}`;
  const body = (
    <>
      <RegMark status={course.status} />
      <b className="break-words text-[13px] leading-[1.35]">{course.name}</b>
      {sub && <span className="text-[11.5px] text-muted-foreground">{sub}</span>}
    </>
  );
  return onClick ? (
    <button type="button" style={style} disabled={disabled} onClick={onClick} className={`${look} cursor-pointer text-foreground`}>{body}</button>
  ) : (
    <div style={style} className={look}>{body}</div>
  );
}
