import { expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import type { RegistrationPage } from "@/muscat/api/types";
import { fakeClient } from "../fakeClient";
import type { LiveState } from "../useLiveScreen";
import { RegistrationNoticeScreen } from "./RegistrationNoticeScreen";

const page = (over: Partial<RegistrationPage> = {}): RegistrationPage => ({
  stage: "notice", term: "", termCredits: "", totalCredits: "", message: "",
  notice: [
    { section: "1. 履修登録の注意点", items: [{ title: "履修登録のルール", body: ["履修要覧を参照してください。"] }] },
    { section: "2. 履修登録", items: [{ title: "人数制限が実施された科目を削除する場合", body: ["削除すると追加できません。"] }] },
  ],
  slots: [], irregular: [], irregularAddRef: "", judge: null, noMailRef: "",
  refs: { next: "next", finalCheck: "", reset: "", toJudge: "", back: "", submit: "" },
  ...over,
});
const render = (initial: LiveState<RegistrationPage>) => renderToString(<RegistrationNoticeScreen client={fakeClient()} initial={initial} />);

test("節ごとの枠(h2)、見出しごとに h3、人数制限は赤、次へのボタン、段階の 1 が今", () => {
  const html = render({ status: "ready", page: page() });
  expect(html.match(/<h2[^>]*>([^<]*)</g)?.map((h) => h.replace(/<h2[^>]*>/, ""))).toEqual(["1. 履修登録の注意点<", "2. 履修登録<"]);
  expect(html.match(/<h3/g)).toHaveLength(2);
  expect(html).toMatch(/<h3 class="[^"]*text-error[^"]*">人数制限/);
  expect(html).not.toMatch(/<h3 class="[^"]*text-error[^"]*">履修登録のルール/);
  expect(html).toContain("次へ:授業の選択");
  expect(html).toMatch(/aria-current="step"[^>]*>(?:<span[^>]*>1<\/span>)<span>注意点/);
});

test("次への ref が無ければ押せない", () => {
  expect(render({ status: "ready", page: page({ refs: { ...page().refs, next: "" } }) })).toMatch(/<button[^>]*disabled[^>]*>/);
});

test("段階が読めなければ汎用画面(注意点は出さない)", () => {
  const html = render({ status: "ready", page: page({ stage: "unknown" }) });
  expect(html).not.toContain("次へ:授業の選択");
});
