import type { MuscatClient } from "@/muscat/api/client";
import { ErrorCard } from "@/ui/ErrorCard";
import { NativeLink } from "@/ui/NativeLink";
import { PageLoading } from "@/ui/PageLoading";
import { GenericSections } from "./GenericSections";
import { useLivePage, type LiveState } from "./useLivePage";

/** 構造が分からない画面を、生きたページを読んで最低限使える形で出す */
export function GenericScreen({ client, initial }: { client: MuscatClient; doc?: Document; initial?: LiveState }) {
  const { status, page, error, run } = useLivePage(client, initial);
  return (
    // 左寄せで、横いっぱいには広げない(入力欄や項目名と値が、離れて見えないように)
    <div className="flex w-full flex-col">
      {/* 画面の上端に横いっぱいの帯で出す */}
      <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-muted px-4 py-2 text-sm text-muted-foreground">
        <span>この画面は汎用画面で表示しています。崩れて見えるときは元の画面で操作してください</span>
        <NativeLink />
      </div>
      <div className="flex w-full max-w-4xl flex-col gap-3 p-4">
        {status === "error" && <ErrorCard>{error}</ErrorCard>}
        {status === "loading" && <PageLoading />}
        {page && <GenericSections blocks={page.blocks} run={(steps) => void run(steps)} />}
      </div>
    </div>
  );
}
