import type { RegChanges } from "@/muscat/api/registrationChanges";
import type { RegAddTarget, RegCourse, RegistrationPage } from "@/muscat/api/types";
import { Button } from "@/ui/Button";
import { RegCard, RegMark } from "./RegCard";
import { RegChangesList } from "./RegChangesList";
import { RegGrid } from "./RegGrid";

type Props = {
  page: RegistrationPage;
  changes: RegChanges;
  placeOf: (c: RegCourse) => string;
  busy: boolean;
  /** 状態を読めない授業があるとき、追加・最終確認を止める */
  blocked: boolean;
  onAdd: (target: RegAddTarget) => void;
  onOpen: (course: RegCourse) => void;
  onReset: () => void;
  onFinalCheck: () => void;
};

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-b border-border px-3 py-2 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5"><span className="size-3.5 rounded-[2px] border border-input bg-card" />登録済</span>
      <span className="inline-flex items-center gap-1.5"><RegMark status="selected" />提出すると追加</span>
      <span className="inline-flex items-center gap-1.5"><RegMark status="error" />直さないと提出できない</span>
      <span className="inline-flex items-center gap-1"><RegMark status="locked" />変更不可</span>
    </div>
  );
}

/** 授業の選択(stage select)。時間割・不定期科目・今回の変更 */
export function RegSelect({ page, changes, placeOf, busy, blocked, onAdd, onOpen, onReset, onFinalCheck }: Props) {
  const count = changes.added.length + changes.removed.length;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[4px] border border-border bg-card px-3.5 py-2.5">
        <b className="text-sm">{page.term}</b>
        {page.termCredits && <span className="text-muted-foreground">この学期 <b className="text-foreground">{page.termCredits}</b> 単位</span>}
        {page.totalCredits && <span className="text-muted-foreground">履修中の合計 <b className="text-foreground">{page.totalCredits}</b> 単位</span>}
        <div className="ml-auto flex gap-2 max-[767px]:w-full max-[767px]:*:h-11 max-[767px]:*:flex-1">
          <Button variant="secondary" disabled={busy || !page.refs.reset} onClick={onReset}>変更をすべて取り消す</Button>
          <Button disabled={busy || blocked || !page.refs.finalCheck} onClick={onFinalCheck}>{count ? `最終確認へ(変更 ${count} 件)` : "最終確認へ"}</Button>
        </div>
      </div>
      <section className="rounded-[4px] border border-border bg-card">
        <Legend />
        <RegGrid slots={page.slots} disabled={busy} addDisabled={busy || blocked} onAdd={onAdd} onOpen={onOpen} />
        {(page.irregular.length > 0 || page.irregularAddRef) && (
          <div className="flex flex-col gap-2 border-t border-border px-3 py-2.5">
            <h2 className="m-0 text-[12.5px] font-bold">不定期科目</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
              {page.irregular.map((c, i) => <RegCard key={`${c.code}-${i}`} course={c} disabled={busy} onClick={() => onOpen(c)} />)}
            </div>
            {page.irregularAddRef && (
              <div className="max-[767px]:*:h-11 max-[767px]:*:w-full">
                <Button variant="secondary" disabled={busy || blocked} onClick={() => onAdd("irregular")}>+ 不定期科目を追加</Button>
              </div>
            )}
          </div>
        )}
      </section>
      <RegChangesList changes={changes} placeOf={placeOf} />
    </>
  );
}
