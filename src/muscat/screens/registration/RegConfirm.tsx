import { Button } from "@/ui/Button";

/** 取り消せない操作の前の確認の小窓。busy の間は押せない */
export function RegConfirm({ message, okLabel, busy, onOk, onCancel }: { message: string; okLabel: string; busy: boolean; onOk: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onClick={onCancel}>
      <div role="alertdialog" aria-modal="true" aria-label="確認" className="flex w-full max-w-sm flex-col gap-4 rounded-[4px] border border-border bg-card p-4" onClick={(e) => e.stopPropagation()}>
        <p className="m-0 text-sm leading-[1.7]">{message}</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={onCancel}>キャンセル</Button>
          <Button disabled={busy} onClick={onOk}>{okLabel}</Button>
        </div>
      </div>
    </div>
  );
}
