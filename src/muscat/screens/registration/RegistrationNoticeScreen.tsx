import { IconChevronRight } from "@tabler/icons-react";
import type { MuscatClient } from "@/muscat/api/client";
import type { RegistrationPage } from "@/muscat/api/types";
import { BusyOverlay } from "@/ui/BusyOverlay";
import { Button } from "@/ui/Button";
import { ErrorCard } from "@/ui/ErrorCard";
import { PageLoading } from "@/ui/PageLoading";
import { GenericScreen } from "../generic/GenericScreen";
import { useLiveScreen, type LiveState } from "../useLiveScreen";
import { RegSteps } from "./RegSteps";

const read = (c: MuscatClient) => c.registration.read();

/** 履修登録の注意点(Pkx005)。読めなかったとき(文言の変更など)は汎用画面 */
export function RegistrationNoticeScreen({ client, initial }: { client: MuscatClient; doc?: Document; initial?: LiveState<RegistrationPage> }) {
  const { status, page, error, busy = false, run } = useLiveScreen(client, read, initial);
  if (page && page.stage !== "notice") return <GenericScreen client={client} />;
  return (
    <div className="mx-auto flex w-full max-w-[980px] flex-col gap-3 p-4">
      {status === "error" && <ErrorCard>{error}</ErrorCard>}
      {status === "loading" && !page && <PageLoading />}
      {page && (
        <BusyOverlay busy={busy}>
          <div className="flex flex-col gap-3">
            <RegSteps step={1} />
            {page.notice.map((s) => (
              <section key={s.section} className="rounded-[4px] border border-border bg-card">
                <h2 className="m-0 border-b border-border bg-muted px-4 py-2.5 text-sm font-semibold">{s.section}</h2>
                <div className="flex flex-col px-4 pb-3 pt-1">
                  {s.items.map((n) => (
                    <div key={n.title}>
                      {/* 人数制限は削除すると戻せないので赤で目立たせる */}
                      <h3 className={`mb-0.5 mt-3.5 text-[13.5px] font-semibold ${n.title.includes("人数制限") ? "text-error" : ""}`}>{n.title}</h3>
                      {n.body.map((line) => <p key={line} className="m-0 text-[13.5px] leading-[1.7]">{line}</p>)}
                    </div>
                  ))}
                </div>
              </section>
            ))}
            <div className="flex justify-end max-[767px]:*:h-11 max-[767px]:*:w-full">
              <Button disabled={!page.refs.next} onClick={() => void run((c) => c.press(page.refs.next), undefined, "次へ進めませんでした")}>
                次へ:授業の選択<IconChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </div>
        </BusyOverlay>
      )}
    </div>
  );
}
