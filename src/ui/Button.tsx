import type { ReactNode } from "react";
import StarwindButton from "@/components/starwind/button/Button";
import { Spin } from "./Spin";

type Props = {
  children: ReactNode;
  onClick?: () => void;
  /** danger: 危険な操作。白地・赤の文字と枠 */
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  /** 押した直後の処理中。丸いアイコンに変わり、押せなくなる(文字は透明で残すので幅は動かない) */
  loading?: boolean;
  /** 記号だけのボタンの読み上げ名 */
  label?: string;
};

export function Button({ children, onClick, variant = "primary", disabled, loading, label }: Props) {
  return (
    <StarwindButton variant={variant === "danger" ? "outline" : variant} size="sm" onClick={onClick} disabled={disabled || loading} className={variant === "danger" ? "relative border-error! bg-card! text-error! hover:bg-error/5!" : "relative"} aria-busy={loading || undefined} aria-label={label}>
      {loading ? (
        <>
          <span className="invisible">{children}</span>
          <Spin className="absolute size-4" />
        </>
      ) : (
        children
      )}
    </StarwindButton>
  );
}
