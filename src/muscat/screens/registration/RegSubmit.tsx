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

const DISCLAIMER = "※本拡張機能は元の画面との照合を行ったうえで提出しますが、その確実性を保証するものではありません。\n提出後は、確認メールまたは MUSCAT の履修登録画面にて申請が完了していることを必ずご自身で確認してください。\n確認を怠ったことにより申請が完了していなかった場合、開発者は一切の責任を負いかねます。";

/** 確認(stage confirm)と見込判定(stage judge)。どちらも結果の文と今回の変更を出す */
export function RegSubmit({ page, changes, placeOf, busy, blocked, noMail, onNoMail, onBack, onJudge, onSubmit }: Props) {
  const actions = "flex justify-end gap-2 max-[767px]:flex-col max-[767px]:*:h-11";
  return (
    <>
      {/* 見込判定の案内(「提出ボタンをクリックしてください」)は提出の枠と重なるので出さない */}
      {page.message && page.stage !== "judge" && <p role="status" className="m-0 rounded-[4px] border border-border bg-card px-3.5 py-2.5 text-sm">{page.message}</p>}
      <RegChangesList changes={changes} placeOf={placeOf} emptyText={page.stage === "judge" ? "変更はありません(今の登録内容のまま提出します)" : undefined} />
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
          <section className="rounded-[4px] border border-border bg-card">
            <h2 className="m-0 border-b border-border bg-muted px-3.5 py-2 text-[12.5px] font-bold">提出</h2>
            <div className="flex flex-col gap-2 px-3.5 py-2.5">
              <Checkbox label="確認メールを配信しない" checked={noMail} disabled={busy} onChange={onNoMail} />
              <p className="m-0 whitespace-pre-line text-[12px] leading-[1.7] text-muted-foreground">{DISCLAIMER}</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-border px-3.5 py-2.5 max-[767px]:flex-col-reverse max-[767px]:*:h-11">
              {page.refs.back && <Button variant="secondary" disabled={busy} onClick={onBack}>授業の選択へ戻る</Button>}
              <Button disabled={busy || blocked || !page.refs.submit} onClick={onSubmit}>提出する</Button>
            </div>
          </section>
        </>
      )}
    </>
  );
}
