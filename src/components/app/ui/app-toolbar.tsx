import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * AppToolbar — horizontal action row used above tables, lists and boards.
 *
 * Layout: leading slot (title / tabs / filters) fills, trailing slot holds
 * primary actions. Wraps gracefully on narrow viewports.
 */
export type AppToolbarProps = HTMLAttributes<HTMLDivElement> & {
  leading?: ReactNode;
  trailing?: ReactNode;
  sticky?: boolean;
};

export function AppToolbar({
  leading, trailing, sticky, className, children, ...rest
}: AppToolbarProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-2xl border border-border/60 bg-card/70 px-3 py-2 backdrop-blur-sm",
        sticky && "sticky top-2 z-20",
        className,
      )}
      {...rest}
    >
      {leading ? <div className="flex min-w-0 flex-1 items-center gap-2">{leading}</div> : null}
      {children}
      {trailing ? <div className="flex items-center gap-2">{trailing}</div> : null}
    </div>
  );
}
