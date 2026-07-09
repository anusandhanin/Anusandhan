import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Pin, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export type ContextWidgetProps = {
  id: string;
  title: string;
  icon?: LucideIcon;
  badge?: string;
  defaultOpen?: boolean;
  onRefresh?: () => void;
  actions?: ReactNode;
  children: ReactNode;
  emptyHint?: ReactNode;
  isEmpty?: boolean;
};

/**
 * A single card inside the Contextual Intelligence Panel.
 * Supports collapse/expand, refresh, pin (visual only), and an
 * intelligent empty state fallback so the panel never feels empty.
 */
export function ContextWidget({
  id,
  title,
  icon: Icon,
  badge,
  defaultOpen = true,
  onRefresh,
  actions,
  children,
  emptyHint,
  isEmpty,
}: ContextWidgetProps) {
  const storageKey = `ctx:widget:${id}:open`;
  const [open, setOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return defaultOpen;
    const v = window.localStorage.getItem(storageKey);
    return v == null ? defaultOpen : v === "1";
  });
  const [pinned, setPinned] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(`ctx:widget:${id}:pinned`) === "1";
  });

  function toggle() {
    setOpen((prev) => {
      const next = !prev;
      try { window.localStorage.setItem(storageKey, next ? "1" : "0"); } catch { /* noop */ }
      return next;
    });
  }

  function togglePin() {
    setPinned((prev) => {
      const next = !prev;
      try { window.localStorage.setItem(`ctx:widget:${id}:pinned`, next ? "1" : "0"); } catch { /* noop */ }
      return next;
    });
  }

  return (
    <section
      className={cn(
        "rounded-xl border border-border/60 bg-card/60 backdrop-blur-sm",
        "transition-all duration-200 hover:border-border hover:shadow-sm",
        pinned && "ring-1 ring-brand/30",
      )}
    >
      <header className="flex items-center gap-2 px-3 py-2">
        <button
          type="button"
          onClick={toggle}
          className="flex items-center gap-2 min-w-0 flex-1 text-left"
          aria-expanded={open}
        >
          {Icon ? <Icon className="size-3.5 text-muted-foreground shrink-0" aria-hidden /> : null}
          <span className="truncate text-[12px] font-semibold text-foreground">{title}</span>
          {badge ? (
            <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-brand-soft text-brand">
              {badge}
            </span>
          ) : null}
        </button>
        <div className="flex items-center gap-0.5">
          {actions}
          {onRefresh ? (
            <button
              type="button"
              onClick={onRefresh}
              className="size-6 grid place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition"
              aria-label="Refresh"
            >
              <RefreshCw className="size-3" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={togglePin}
            className={cn(
              "size-6 grid place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition",
              pinned && "text-brand",
            )}
            aria-label={pinned ? "Unpin" : "Pin"}
          >
            <Pin className="size-3" />
          </button>
          <button
            type="button"
            onClick={toggle}
            className="size-6 grid place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition"
            aria-label={open ? "Collapse" : "Expand"}
          >
            {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        </div>
      </header>
      {open ? (
        <div className="px-3 pb-3 pt-1 text-[12px] text-muted-foreground">
          {isEmpty ? (
            <div className="rounded-lg border border-dashed border-border/60 bg-muted/30 px-3 py-3 text-[11px] leading-relaxed">
              {emptyHint ?? "Nothing here yet — Raman will fill this in as you learn."}
            </div>
          ) : (
            children
          )}
        </div>
      ) : null}
    </section>
  );
}
