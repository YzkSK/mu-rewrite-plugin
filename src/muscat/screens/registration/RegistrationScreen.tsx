import { useState } from "react";
import type { MuscatClient } from "@/muscat/api/client";
import type { RegAddTarget, RegCandidates, RegCourse, RegStage, RegistrationPage } from "@/muscat/api/types";
import { BusyOverlay } from "@/ui/BusyOverlay";
import { ErrorCard } from "@/ui/ErrorCard";
import { PageLoading } from "@/ui/PageLoading";
import { GenericScreen } from "../generic/GenericScreen";
import { useLiveScreen, type LiveState } from "../useLiveScreen";
import { RegAddSheet } from "./RegAddSheet";
import { coursePlace } from "./RegChangesList";
import { RegConfirm } from "./RegConfirm";
import { RegCourseDrawer } from "./RegCourseDrawer";
import { RegDone } from "./RegDone";
import { RegSelect } from "./RegSelect";
import { RegSteps } from "./RegSteps";
import { RegSubmit } from "./RegSubmit";
import { coursesOf, diffCourses, draftOf, hasUnknownCourse, readdedOf, UNREADABLE_MESSAGE, type RegChanges } from "@/muscat/api/registrationChanges";

const read = (c: MuscatClient) => c.registration.read();

const STEP = { select: 2, confirm: 3, judge: 3, done: 4 } as const;
const isShown = (stage: RegStage): stage is keyof typeof STEP => stage in STEP;

type Ask = { message: string; okLabel: string; onOk: () => void };

/**
 * 最初に読んだ授業の一覧。「今回の変更」の削除と、消して入れ直した授業を知るのに使う。
 * 元のページがまるごと差し替わると画面は作り直されるので、コンポーネントの外に持つ
 * shortcut: 注意点を通らずに履修登録へ入り直す道があると古い基準が残る。そういう道が見つかったら入り直しの検出を足す
 */
const first: { current: RegistrationPage | null } = { current: null };
/** テスト用: 基準を捨てる */
export const forgetFirstCourses = () => void (first.current = null);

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
  if (page?.stage === "select") first.current ??= page;
  // 注意点(入り直し)と完了では、次の変更の基準を取り直す
  if (page && (page.stage === "done" || !isShown(page.stage))) first.current = null;

  if (page && !isShown(page.stage)) return <GenericScreen client={client} />;

  const reg = client.registration;
  const go = (op: (c: MuscatClient) => Promise<unknown>, fail: string) => void run(op, undefined, fail);
  const closeAfter = (ok: Promise<boolean>, close: () => void) => void ok.then((done) => done && close());
  const firstCourses = first.current && coursesOf(first.current);
  const changes: RegChanges = page ? diffCourses(firstCourses, coursesOf(page)) : { added: [], removed: [] };
  // 削除した授業は今のページに無いので、最初のページのコマも探す
  const placeOf = (c: RegCourse) => coursePlace([page, first.current], c);

  // 元のページに状態を読めない授業があるときは、画面からの操作を止める(押す前に元のページでも確かめる)
  const blocked = !!page && hasUnknownCourse(page);
  // 画面が見せている変更内容。最終確認・提出のとき、元のページと同じか突き合わせるために渡す
  const draft = draftOf(changes);

  const openAdd = (target: RegAddTarget) => go(async () => setAdd(await reg.openAdd(target)), "追加の候補を開けませんでした");
  const choose = (title: string, checked: Record<string, boolean>) => closeAfter(run(() => reg.choose(title, checked), undefined, "追加できませんでした"), () => setAdd(null));
  const cancelAdd = () => closeAfter(run(() => reg.cancelAdd(), undefined, "閉じられませんでした"), () => setAdd(null));
  const remove = (course: RegCourse) =>
    setAsk({
      message: course.status === "selected" ? "この授業の追加を取り消します" : "削除は提出するまで申請されません。人数制限の科目は削除すると戻せません",
      okLabel: course.status === "selected" ? "取り消す" : "削除する",
      onOk: () => closeAfter(run(() => reg.remove(course), undefined, "削除できませんでした"), () => setPicked(null)),
    });

  return (
    <div className="flex w-full flex-col gap-3 p-4">
      {status === "error" && <ErrorCard>{error}</ErrorCard>}
      {status === "loading" && !page && <PageLoading />}
      {page && (
        <BusyOverlay busy={busy}>
          <div className="flex flex-col gap-3">
            <RegSteps step={STEP[page.stage as keyof typeof STEP]} />
            {blocked && page.stage !== "done" && <p role="alert" className="m-0 rounded-[4px] border border-error p-2.5 text-[13px] leading-[1.6]">{UNREADABLE_MESSAGE}</p>}
            {page.stage === "select" && (
              <RegSelect
                page={page}
                changes={changes}
                placeOf={placeOf}
                busy={busy}
                blocked={blocked}
                onAdd={(target) => void openAdd(target)}
                onOpen={setPicked}
                onReset={() => setAsk({ message: "今回の変更をすべて取り消します", okLabel: "取り消す", onOk: () => go(() => reg.reset(), "取り消せませんでした") })}
                onFinalCheck={() => go(() => reg.toFinalCheck(draft, readdedOf(firstCourses, coursesOf(page)).map((c) => c.code)),"最終確認へ進めませんでした")}
              />
            )}
            {(page.stage === "confirm" || page.stage === "judge") && (
              <RegSubmit
                page={page}
                changes={changes}
                placeOf={placeOf}
                busy={busy}
                blocked={blocked}
                noMail={noMail}
                onNoMail={setNoMail}
                onBack={() => go(() => reg.back(), "戻れませんでした")}
                onJudge={() => go(() => reg.toJudge(), "見込判定へ進めませんでした")}
                onSubmit={() => setAsk({ message: "提出すると申請されます", okLabel: "提出する", onOk: () => go(() => reg.submit(noMail, draft), "提出できませんでした") })}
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
          blocked={blocked}
          onClose={() => setPicked(null)}
          readSyllabus={() => reg.syllabus(picked.syllabusRef)}
          onRemove={() => remove(picked)}
        />
      )}
      {add && <RegAddSheet candidates={add} busy={busy} onConfirm={(checked) => choose(add.title, checked)} onCancel={cancelAdd} />}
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
