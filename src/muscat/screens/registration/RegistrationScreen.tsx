import { useRef, useState } from "react";
import type { MuscatClient } from "@/muscat/api/client";
import type { RegCandidates, RegCourse, RegStage, RegistrationPage } from "@/muscat/api/types";
import { BusyOverlay } from "@/ui/BusyOverlay";
import { ErrorCard } from "@/ui/ErrorCard";
import { PageLoading } from "@/ui/PageLoading";
import { GenericScreen } from "../generic/GenericScreen";
import { useLiveScreen, type LiveState } from "../useLiveScreen";
import { RegAddSheet } from "./RegAddSheet";
import { RegConfirm } from "./RegConfirm";
import { RegCourseDrawer } from "./RegCourseDrawer";
import { RegDone } from "./RegDone";
import { RegSelect } from "./RegSelect";
import { RegSteps } from "./RegSteps";
import { RegSubmit } from "./RegSubmit";
import { coursesOf, diffCourses, type RegChanges } from "./regChanges";

const read = (c: MuscatClient) => c.registration.read();

const STEP = { select: 2, confirm: 3, judge: 4, done: 5 } as const;
const isShown = (stage: RegStage): stage is keyof typeof STEP => stage in STEP;

type Ask = { message: string; okLabel: string; onOk: () => void };

/**
 * 履修登録の授業の選択〜完了(Kmd004)。段階が読めないときは汎用画面。
 * 操作はすべて run を通す(busy の間は押せない)
 */
export function RegistrationScreen({ client, initial }: { client: MuscatClient; doc?: Document; initial?: LiveState<RegistrationPage> }) {
  const { status, page, error, busy = false, run } = useLiveScreen(client, read, initial);
  const [picked, setPicked] = useState<RegCourse | null>(null);
  const [add, setAdd] = useState<Pick<RegCandidates, "title" | "list"> | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [noMail, setNoMail] = useState(false);
  // 最初に読んだ授業の一覧。「今回の変更」の削除を知るのに使う(完了したら次の変更の基準を取り直す)
  const first = useRef<RegCourse[] | null>(null);
  if (page?.stage === "select") first.current ??= coursesOf(page);
  if (page?.stage === "done") first.current = null;

  if (page && !isShown(page.stage)) return <GenericScreen client={client} />;

  const reg = client.registration;
  const go = (op: (c: MuscatClient) => Promise<unknown>, fail: string) => void run(op, undefined, fail);
  const closeAfter = (ok: Promise<boolean>, close: () => void) => void ok.then((done) => done && close());
  const changes: RegChanges = page ? diffCourses(first.current, coursesOf(page)) : { added: [], removed: [] };

  const openAdd = (addRef: string) => go(async () => setAdd(await reg.openAdd(addRef)), "追加の候補を開けませんでした");
  const choose = (checked: Record<string, boolean>) => closeAfter(run(() => reg.choose(checked), undefined, "追加できませんでした"), () => setAdd(null));
  const cancelAdd = () => closeAfter(run(() => reg.cancelAdd(), undefined, "閉じられませんでした"), () => setAdd(null));
  const remove = (course: RegCourse) =>
    setAsk({
      message: course.status === "selected" ? "この授業の追加を取り消します" : "削除は提出するまで申請されません。人数制限の科目は削除すると戻せません",
      okLabel: course.status === "selected" ? "取り消す" : "削除する",
      onOk: () => closeAfter(run(() => reg.remove(course.removeRef), undefined, "削除できませんでした"), () => setPicked(null)),
    });

  return (
    <div className="flex w-full flex-col gap-3 p-4">
      {status === "error" && <ErrorCard>{error}</ErrorCard>}
      {status === "loading" && !page && <PageLoading />}
      {page && (
        <BusyOverlay busy={busy}>
          <div className="flex flex-col gap-3">
            <RegSteps step={STEP[page.stage as keyof typeof STEP]} />
            {page.stage === "select" && (
              <RegSelect
                page={page}
                changes={changes}
                busy={busy}
                onAdd={(ref) => void openAdd(ref)}
                onOpen={setPicked}
                onReset={() => setAsk({ message: "今回の変更をすべて取り消します", okLabel: "取り消す", onOk: () => go(() => reg.reset(), "取り消せませんでした") })}
                onFinalCheck={() => go(() => reg.toFinalCheck(), "最終確認へ進めませんでした")}
              />
            )}
            {(page.stage === "confirm" || page.stage === "judge") && (
              <RegSubmit
                page={page}
                changes={changes}
                busy={busy}
                noMail={noMail}
                onNoMail={setNoMail}
                onBack={() => go(() => reg.back(), "戻れませんでした")}
                onJudge={() => go(() => reg.toJudge(), "見込判定へ進めませんでした")}
                onSubmit={() => setAsk({ message: "提出すると申請されます", okLabel: "提出する", onOk: () => go(() => reg.submit(noMail), "提出できませんでした") })}
              />
            )}
            {page.stage === "done" && (
              <RegDone page={page} busy={busy} onBack={() => go(() => reg.back(), "戻れませんでした")} onTimetable={() => go((c) => c.navigate("学生時間割表"), "時間割を開けませんでした")} />
            )}
          </div>
        </BusyOverlay>
      )}
      {page && picked && !ask && (
        <RegCourseDrawer
          course={picked}
          message={page.message}
          busy={busy}
          onClose={() => setPicked(null)}
          onSyllabus={() => go((c) => c.press(picked.syllabusRef), "シラバスを開けませんでした")}
          onRemove={() => remove(picked)}
        />
      )}
      {add && <RegAddSheet candidates={add} busy={busy} onConfirm={choose} onCancel={cancelAdd} />}
      {ask && (
        <RegConfirm
          message={ask.message}
          okLabel={ask.okLabel}
          busy={busy}
          onCancel={() => setAsk(null)}
          onOk={() => {
            setAsk(null);
            ask.onOk();
          }}
        />
      )}
    </div>
  );
}
