import type { RegChanges } from "@/muscat/api/registrationChanges";
import type { RegCourse, RegistrationPage } from "@/muscat/api/types";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { RegChangesList } from "./RegChangesList";

type Props = {
  page: RegistrationPage;
  changes: RegChanges;
  placeOf: (c: RegCourse) => string;
  busy: boolean;
  /** 状態を読めない授業があるとき、見込判定・提出を止める */
  blocked: boolean;
  noMail: boolean;
  onNoMail: (v: boolean) => void;
  onBack: () => void;
  onJudge: () => void;
  onSubmit: () => void;
};

/** 確認(stage confirm)と見込判定(stage judge)。どちらも結果の文と今回の変更を出す */
export function RegSubmit({ page, changes, placeOf, busy, blocked, noMail, onNoMail, onBack, onJudge, onSubmit }: Props) {
  const actions = "flex justify-end gap-2 max-[767px]:flex-col max-[767px]:*:h-11";
  return (
    <>
      {page.message && <p role="status" className="m-0 rounded-[4px] border border-border bg-card px-3.5 py-2.5 text-sm">{page.message}</p>}
      <RegChangesList changes={changes} placeOf={placeOf} />
      {page.stage === "confirm" && (
        <div className={actions}>
          <Button variant="secondary" disabled={busy || !page.refs.back} onClick={onBack}>授業の選択へ戻る</Button>
          <Button disabled={busy || blocked || !page.refs.toJudge} onClick={onJudge}>見込判定へ</Button>
        </div>
      )}
      {page.stage === "judge" && (
        <>
          {page.judge && (
            <section className="rounded-[4px] border border-border bg-card">
              <h2 className="m-0 border-b border-border bg-muted px-3.5 py-2 text-[12.5px] font-bold">{page.judge.title}</h2>
              <p className="m-0 px-3.5 py-2.5 text-sm leading-[1.7]">{page.judge.result}</p>
            </section>
          )}
          <Checkbox label="確認メールを配信しない" checked={noMail} disabled={busy} onChange={onNoMail} />
          <div className={actions}>
            {page.refs.back && <Button variant="secondary" disabled={busy} onClick={onBack}>授業の選択へ戻る</Button>}
            <Button disabled={busy || blocked || !page.refs.submit} onClick={onSubmit}>提出する</Button>
          </div>
        </>
      )}
    </>
  );
}
