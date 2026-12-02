import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/starwind/sheet";

/** 右から出るシート。767px 以下は下から出る幅いっぱいの形。✕・Esc・幕で onClose */
export function RegSheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer: ReactNode }) {
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="max-[767px]:inset-x-0 max-[767px]:inset-y-auto max-[767px]:bottom-0 max-[767px]:h-auto max-[767px]:max-h-[85dvh] max-[767px]:w-full max-[767px]:max-w-none max-[767px]:border-l-0 max-[767px]:border-t sm:max-w-[480px]">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4">{children}</div>
        <SheetFooter>{footer}</SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
