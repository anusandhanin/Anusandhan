/**
 * Reusable rail column for the studio hero left/right slots.
 * Groups labelled sections of quick actions, recents, or starters.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StudioRailSectionProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function StudioRailSection({
  title,
  children,
  action,
  className,
}: StudioRailSectionProps) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border/60 bg-card/70 p-3 backdrop-blur-sm",
        className,
      )}
    >
      <header className="mb-2 flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {title}
        </h3>
        {action}
      </header>
      <div className="flex flex-col gap-1.5">{children}</div>
    </section>
  );
}

interface StudioRailItemProps {
  label: ReactNode;
  meta?: ReactNode;
  icon?: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}

export function StudioRailItem({ label, meta, icon, onClick, disabled }: StudioRailItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-foreground/90 transition hover:bg-muted/60 disabled:pointer-events-none disabled:opacity-50"
    >
      {icon ? <span className="text-muted-foreground group-hover:text-foreground">{icon}</span> : null}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {meta ? <span className="text-[11px] text-muted-foreground">{meta}</span> : null}
    </button>
  );
}
