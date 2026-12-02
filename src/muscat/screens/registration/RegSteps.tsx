// 見込判定は確認と同じ画面に出す(結果の文が 1 つだけなので)
const LABELS = ["注意点", "授業の選択", "確認", "完了"];

const LOOK = {
  now: { li: "font-bold text-primary shadow-[inset_0_-3px_0_var(--primary)]", num: "bg-primary text-primary-foreground" },
  done: { li: "text-foreground/80", num: "border border-primary text-primary" },
  next: { li: "text-muted-foreground", num: "border border-input text-muted-foreground" },
};

/** 履修登録の 4 つの段階。今の段階は aria-current="step"、済んだ段階は ✓ */
export function RegSteps({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="履修登録の段階" className="m-0 grid list-none grid-cols-4 rounded-[4px] border border-border bg-card p-0 text-[13px]">
      {LABELS.map((label, i) => {
        const n = i + 1;
        const look = LOOK[n === step ? "now" : n < step ? "done" : "next"];
        return (
          <li
            key={label}
            aria-current={n === step ? "step" : undefined}
            // 狭い画面は番号の下に文字を置く(4 列でも横に入らない)
            className={`flex h-[70px] items-center justify-center gap-2 border-r border-border/60 last:border-r-0 max-[767px]:h-14 max-[767px]:flex-col max-[767px]:gap-0.5 max-[767px]:text-[11px] ${look.li}`}
          >
            <span className={`grid size-[22px] place-items-center rounded-[2px] text-xs font-bold ${look.num}`}>{n < step ? "✓" : n}</span>
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
