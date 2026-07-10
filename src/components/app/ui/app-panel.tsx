import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * AppPanel — the canonical secondary content panel.
 *
 * Used for context sidebars, revision panels, right-column knowledge cards
 * — anything that is not the main content but is not floating (see AppCard
 * for card surfaces and AppDialog / AppDrawer for overlays).
 */
export type AppPanelProps = HTMLAttributes<HTMLElement> & {
  title?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  padding?: "sm" | "md";
};

const PADDING = { sm: "p-3", md: "p-4" } as const;

export function AppPanel({
  title, eyebrow, actions, footer, padding = "md", className, children, ...rest
}: AppPanelProps) {
  return (
    <aside
      className={cn(
        "rounded-2xl border border-border/60 bg-card/70 backdrop-blur-sm",
        "shadow-[var(--shadow-card,0_1px_2px_rgba(0,0,0,0.04))]",
        className,
      )}
      {...rest}
    >
      {(title || actions || eyebrow) && (
        <header className={cn("flex items-center gap-2 border-b border-border/60", PADDING[padding])}>
          <div className="min-w-0 flex-1">
            {eyebrow ? (
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {eyebrow}
              </div>
            ) : null}
            {title ? (
              <div className="text-[13px] font-semibold text-foreground truncate">{title}</div>
            ) : null}
          </div>
          {actions ? <div className="flex items-center gap-1 shrink-0">{actions}</div> : null}
        </header>
      )}
      <div className={PADDING[padding]}>{children}</div>
      {footer ? (
        <footer className={cn("border-t border-border/60 text-xs text-muted-foreground", PADDING[padding])}>
          {footer}
        </footer>
      ) : null}
    </aside>
  );
}
