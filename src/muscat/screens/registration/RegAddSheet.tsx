import { useState } from "react";
import type { RegCandidates } from "@/muscat/api/types";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { RegMark } from "./RegCard";
import { RegSheet } from "./RegSheet";

type Props = {
  candidates: Pick<RegCandidates, "title" | "list">;
  busy: boolean;
  /** 授業コード → 入れたい状態 */
  onConfirm: (checked: Record<string, boolean>) => void;
  onCancel: () => void;
};

/** コマの候補をチェックで選ぶシート。チェック済み = 今そのコマにある授業 */
export function RegAddSheet({ candidates, busy, onConfirm, onCancel }: Props) {
  const [checked, setChecked] = useState(() => Object.fromEntries(candidates.list.map((r) => [r.code, r.checked])));
  return (
    <RegSheet
      title={candidates.title || "授業を追加"}
      onClose={onCancel}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={onCancel}>やめる</Button>
          <Button disabled={busy} onClick={() => onConfirm(checked)}>確定</Button>
        </div>
      }
    >
      {candidates.list.length === 0 && <p className="m-0 text-sm text-muted-foreground">このコマに選べる授業はありません</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {candidates.list.map((r) => (
          <li key={r.boxRef || r.code} className={`flex flex-col gap-0.5 rounded-[4px] border border-border p-2.5 ${r.status === "locked" ? "bg-muted" : "bg-card"}`}>
            <div className="flex items-center gap-2">
              {/* 変更不可(鍵)の授業はチェックを変えられない(外すと削除、付けると追加になってしまう) */}
              <Checkbox label={r.name} checked={checked[r.code] ?? r.checked} disabled={busy || !r.boxRef || r.status === "locked"} onChange={(v) => setChecked((s) => ({ ...s, [r.code]: v }))} />
              <RegMark status={r.status} />
            </div>
            {/* 科目名の頭に揃える(チェック枠 16px + 間 8px) */}
            <span className="pl-6 text-[11.5px] text-muted-foreground">{[r.teacher, r.room, r.credits && `${r.credits} 単位`].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ul>
    </RegSheet>
  );
}
