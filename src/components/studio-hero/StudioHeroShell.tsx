/**
 * Studio Hero Shell — the workspace-grade hero frame shared by every studio
 * page (Mind Maps, Infographics, Ask Raman, Learning Hub, Planner).
 *
 * Additive: mounts around the existing studio surface, never replaces it.
 * Zero business logic. Pure presentation + layout primitives.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StudioHeroShellProps {
  /** Small kicker (e.g. "Mind Maps · Studio"). */
  kicker?: ReactNode;
  /** Primary headline. */
  title: ReactNode;
  /** Supporting sentence. */
  subtitle?: ReactNode;
  /** Left rail slot (starters, filters, thumbnails). */
  leftRail?: ReactNode;
  /** Right rail slot (quick actions, uploads, recents). */
  rightRail?: ReactNode;
  /** Center stage — the living/animated canvas or workspace preview. */
  stage: ReactNode;
  /** Row of stat chips above the stage. */
  stats?: ReactNode;
  /** Row of CTAs anchored bottom of the stage. */
  actions?: ReactNode;
  /** Optional personalization strip below the title. */
  contextLine?: ReactNode;
  /** Extra classes on the outer wrapper. */
  className?: string;
  /** Fixed stage height in px on desktop (mobile always auto). Default 420. */
  stageHeight?: number;
}

export function StudioHeroShell({
  kicker,
  title,
  subtitle,
  leftRail,
  rightRail,
  stage,
  stats,
  actions,
  contextLine,
  className,
  stageHeight = 420,
}: StudioHeroShellProps) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl border border-border/60",
        "bg-gradient-to-br from-background via-background to-muted/40",
        "shadow-[0_20px_80px_-40px_rgba(15,23,42,0.25)]",
        className,
      )}
    >
      {/* ambient wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(1200px 400px at 20% -10%, color-mix(in oklab, var(--primary) 12%, transparent), transparent 60%), radial-gradient(900px 400px at 100% 110%, color-mix(in oklab, var(--primary) 8%, transparent), transparent 60%)",
        }}
      />

      <div className="relative grid gap-6 p-6 lg:p-8 xl:grid-cols-[minmax(200px,240px)_1fr_minmax(200px,240px)]">
        {/* Left rail */}
        {leftRail ? (
          <aside className="order-2 xl:order-1">
            <div className="flex flex-col gap-4">{leftRail}</div>
          </aside>
        ) : null}

        {/* Center */}
        <div className={cn("order-1 flex flex-col gap-5", !leftRail && "xl:col-start-1", !rightRail && "xl:col-end-4")}>
          <header className="flex flex-col gap-2">
            {kicker ? (
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {kicker}
              </p>
            ) : null}
            <h1 className="font-serif text-3xl leading-tight text-foreground md:text-4xl xl:text-[42px]">
              {title}
            </h1>
            {subtitle ? (
              <p className="max-w-2xl text-sm text-muted-foreground md:text-[15px]">{subtitle}</p>
            ) : null}
            {contextLine ? <div className="pt-1">{contextLine}</div> : null}
          </header>

          {stats ? <div className="flex flex-wrap items-center gap-2">{stats}</div> : null}

          <div
            className="relative overflow-hidden rounded-2xl border border-border/60 bg-card/60 backdrop-blur-sm"
            style={{ minHeight: stageHeight }}
          >
            {stage}
            {actions ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-4">
                <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-background/85 p-2 shadow-lg backdrop-blur">
                  {actions}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right rail */}
        {rightRail ? (
          <aside className="order-3">
            <div className="flex flex-col gap-4">{rightRail}</div>
          </aside>
        ) : null}
      </div>
    </section>
  );
}
