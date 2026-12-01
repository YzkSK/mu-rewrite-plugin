import type { MuscatClient } from "@/muscat/api/client";
import type { RegistrationPage } from "@/muscat/api/types";
import { ErrorCard } from "@/ui/ErrorCard";
import { PageLoading } from "@/ui/PageLoading";
import { GenericScreen } from "../generic/GenericScreen";
import { useLiveScreen, type LiveState } from "../useLiveScreen";
import { RegCard, RegMark } from "./RegCard";
import { RegGrid } from "./RegGrid";
import { RegSteps } from "./RegSteps";

const read = (c: MuscatClient) => c.registration.read();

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

/**
 * 履修登録の授業の選択(Kmd004)。今は表示だけ(操作は元の画面)。
 * 授業の選択以外の段階(確認・見込判定・完了)と、段階が読めないときは汎用画面
 */
export function RegistrationScreen({ client, initial }: { client: MuscatClient; doc?: Document; initial?: LiveState<RegistrationPage> }) {
  const { status, page, error } = useLiveScreen(client, read, initial);
  if (page && page.stage !== "select") return <GenericScreen client={client} />;
  return (
    <div className="flex w-full flex-col gap-3 p-4">
      {status === "error" && <ErrorCard>{error}</ErrorCard>}
      {status === "loading" && !page && <PageLoading />}
      {page && (
        <>
          <RegSteps step={2} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[4px] border border-border bg-card px-3.5 py-2.5">
            <b className="text-sm">{page.term}</b>
            {page.termCredits && <span className="text-muted-foreground">この学期 <b className="text-foreground">{page.termCredits}</b> 単位</span>}
            {page.totalCredits && <span className="text-muted-foreground">履修中の合計 <b className="text-foreground">{page.totalCredits}</b> 単位</span>}
          </div>
          <p className="m-0 text-xs text-muted-foreground">追加・削除・申請は、いまは『元の画面で開く』から行ってください</p>
          <section className="rounded-[4px] border border-border bg-card">
            <Legend />
            <RegGrid slots={page.slots} />
            {page.irregular.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-border px-3 py-2.5">
                <h2 className="m-0 text-[12.5px] font-bold">不定期科目</h2>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
                  {page.irregular.map((c, i) => <RegCard key={`${c.code}-${i}`} course={c} />)}
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
