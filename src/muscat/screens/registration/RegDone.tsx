import type { RegistrationPage } from "@/muscat/api/types";
import { Button } from "@/ui/Button";

/** 完了(stage done)。時間割で確かめるか、続けて変更する */
export function RegDone({ page, busy, onTimetable, onBack }: { page: RegistrationPage; busy: boolean; onTimetable: () => void; onBack: () => void }) {
  return (
    <>
      <p role="status" className="m-0 rounded-[4px] border border-border bg-card px-3.5 py-4 text-[15px] font-semibold">{page.message}</p>
      <div className="flex justify-end gap-2 max-[767px]:flex-col max-[767px]:*:h-11">
        <Button variant="secondary" disabled={busy} onClick={onBack}>続けて変更する</Button>
        <Button disabled={busy} onClick={onTimetable}>学生時間割表で確認する</Button>
      </div>
    </>
  );
}
