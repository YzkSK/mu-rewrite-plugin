import type { RegChanges } from "@/muscat/api/registrationChanges";

const TAG = "rounded-[2px] px-1.5 text-[11px] font-bold leading-[18px]";

/** 「今回の変更」。変更が無ければ何も出さない */
export function RegChangesList({ changes }: { changes: RegChanges }) {
  if (!changes.added.length && !changes.removed.length) return null;
  return (
    <section className="rounded-[4px] border border-border bg-card">
      <h2 className="m-0 border-b border-border bg-muted px-3.5 py-2 text-[12.5px] font-bold">今回の変更</h2>
      <ul className="m-0 flex list-none flex-col gap-1.5 px-3.5 py-2.5 text-[13px]">
        {changes.added.map((c) => <li key={`a${c.code}${c.name}`} className="flex items-center gap-2"><span className={`${TAG} bg-primary text-primary-foreground`}>追加</span>{c.name}</li>)}
        {changes.removed.map((c) => <li key={`r${c.code}${c.name}`} className="flex items-center gap-2"><span className={`${TAG} border border-input bg-muted text-muted-foreground`}>削除</span>{c.name}</li>)}
      </ul>
    </section>
  );
}
