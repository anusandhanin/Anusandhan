import type { ReactNode } from "react";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { cn } from "@/lib/utils";

export function DesktopContextPanel({
  children,
  title,
  collapsed,
  onToggle,
}: {
  children: ReactNode;
  title?: string;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <aside
      className={cn(
        "hidden lg:flex flex-col shrink-0 h-[calc(100dvh-5.5rem)] sticky top-[72px] my-3 mr-3",
        "rounded-2xl border border-border/70 bg-card/70 backdrop-blur-xl shadow-sm",
        "transition-[width] duration-300 ease-out overflow-hidden",
        collapsed ? "w-[52px]" : "w-[320px] xl:w-[360px]",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2 px-3 pt-3 pb-2 border-b border-border/50",
          collapsed && "justify-center px-2",
        )}
      >
        {!collapsed && (
          <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground truncate">
            {title ?? "Context"}
          </span>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand context panel" : "Collapse context panel"}
          className={cn(
            "size-8 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition",
            !collapsed && "ml-auto",
          )}
        >
          {collapsed ? <PanelRightOpen className="size-4" /> : <PanelRightClose className="size-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">{children}</div>
      )}
    </aside>
  );
}
