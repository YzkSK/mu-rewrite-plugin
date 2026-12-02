import { IconChevronDown, IconChevronUp, IconFlag, IconFlagFilled, IconX } from "@tabler/icons-react";
import { useState, type ReactNode } from "react";
import type { MuscatClient } from "@/muscat/api/client";
import type { NewsAttachment, NewsDetail } from "@/muscat/api/types";
import { Button } from "@/ui/Button";
import { Panel } from "@/ui/Panel";
import { errorToast } from "@/ui/Toast";
import { errorMessage } from "../errorMessage";
import { postToNewTab } from "../exportFile";
import { sanitizeNewsHtml } from "./sanitize";

type Props = {
  client: MuscatClient;
  detail: NewsDetail;
  busy: boolean;
  onClick: (ref: string, ajax: boolean) => void;
};

const fail = (title: string) => (e: unknown) => {
  const m = errorMessage(e);
  if (m) errorToast(title, m);
};

/** 添付ファイルの名前を並べる。押すとそのファイルを新しいタブで受ける */
function Attachments({ client, files }: { client: MuscatClient; files: NewsAttachment[] }) {
  // 続けて押すと同じファイルが 2 回落ちるので、送っている間は押せなくする
  const [downloading, setDownloading] = useState("");
  const download = (ref: string) => {
    setDownloading(ref);
    client.news.download(ref).then((r) => postToNewTab(r)).catch(fail("ダウンロードできませんでした")).finally(() => setDownloading(""));
  };
  if (files.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {files.map((f) => (
        <Button key={f.ref} variant="secondary" loading={downloading === f.ref} disabled={!!downloading} onClick={() => download(f.ref)}>{f.name}</Button>
      ))}
    </div>
  );
}

/** 開いている詳細。前後・フラグは ajax、閉じるは元のダイアログの閉じるボタン(通信なし) */
export function NewsDetailView({ client, detail, busy, onClick }: Props) {
  const iconBtn = (name: string, icon: ReactNode, off: boolean, fn: () => void, on = false) => (
    <button type="button" aria-label={name} aria-pressed={on || undefined} disabled={off} onClick={fn} className={`grid size-9 cursor-pointer place-items-center rounded-[4px] border-0 bg-transparent hover:bg-muted disabled:cursor-default disabled:opacity-40 ${on ? "text-primary" : "text-foreground"}`}>
      {icon}
    </button>
  );
  const actions = (
    <>
      <div className="flex flex-wrap items-center gap-1 max-[767px]:hidden">
        <Button variant="ghost" disabled={busy || !detail.prevRef} onClick={() => onClick(detail.prevRef, true)}>前の掲示</Button>
        <Button variant="ghost" disabled={busy || !detail.nextRef} onClick={() => onClick(detail.nextRef, true)}>次の掲示</Button>
        <Button variant={detail.flagged ? "primary" : "ghost"} disabled={busy || !detail.flagRef} onClick={() => onClick(detail.flagRef, true)}>
          {detail.flagged ? "フラグを外す" : "フラグ"}
        </Button>
        <Button variant="ghost" disabled={!detail.closeRef} onClick={() => onClick(detail.closeRef, false)}>
          <IconX size={16} aria-label="閉じる" />
        </Button>
      </div>
      {/* 狭い画面はアイコンだけ。閉じるは左上の戻るがあるので出さない */}
      <div className="flex items-center gap-0.5 min-[768px]:hidden">
        {iconBtn("前の掲示", <IconChevronUp size={20} />, busy || !detail.prevRef, () => onClick(detail.prevRef, true))}
        {iconBtn("次の掲示", <IconChevronDown size={20} />, busy || !detail.nextRef, () => onClick(detail.nextRef, true))}
        {iconBtn(detail.flagged ? "フラグを外す" : "フラグ", detail.flagged ? <IconFlagFilled size={20} /> : <IconFlag size={20} />, busy || !detail.flagRef, () => onClick(detail.flagRef, true), detail.flagged)}
      </div>
    </>
  );
  return (
    <Panel title="掲示" actions={actions} stickyHeader>
      <div className="flex flex-col gap-3">
        <h2 className="m-0 text-base font-bold">{detail.title}</h2>
        <dl className="m-0 flex flex-col gap-2 text-sm">
          {/* 件名は見出しに出しているので、項目には並べない */}
          {detail.fields.filter((f) => f.label !== "件名").map((f, i) => (
            <div key={`${f.label}-${i}`}>
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              {f.label === "本文" ? (
                <dd className="m-0 break-words" dangerouslySetInnerHTML={{ __html: sanitizeNewsHtml(f.html) }} />
              ) : (
                <dd className="m-0 break-words">{f.text}</dd>
              )}
            </div>
          ))}
        </dl>
        {/* 別の掲示に替わったらダウンロード中の表示を捨てるため、ボタンの ref を key にして作り直す(件名は同じものがある) */}
        <Attachments key={detail.attachRef} client={client} files={detail.attachments} />
      </div>
    </Panel>
  );
}
