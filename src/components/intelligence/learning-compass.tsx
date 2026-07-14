/**
 * <LearningCompass /> — the shared intelligence surface.
 *
 * One component, seven variants:
 *   hero | compact | sidebar | inline | floating | dock | widget
 *
 * All variants read from `useLearningCompass()` — no per-variant fetches,
 * no duplicated state. Fully additive: mount anywhere without disturbing
 * existing layouts.
 */

import { Link } from "@tanstack/react-router";
import { ChevronRight, Compass, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  TONE_CLASSES,
  MOMENTUM_ICON,
  useLearningCompass,
  type CompassAction,
  type CompassSnapshot,
} from "@/lib/learning-compass";

export type CompassVariant =
  | "hero" | "compact" | "sidebar" | "inline" | "floating" | "dock" | "widget";

export interface LearningCompassProps {
  variant?: CompassVariant;
  className?: string;
  /** Optional context override — displayed above the recommendation. */
  contextLine?: string;
  /** Cap the action list. */
  limit?: number;
}

function ActionRow({ action, dense }: { action: CompassAction; dense?: boolean }) {
  const t = TONE_CLASSES[action.tone];
  const Icon = action.icon;
  return (
    <Link
      to={action.href}
      className={cn(
        "group flex items-start gap-3 rounded-xl border border-border/60 bg-card/60 p-3 transition-all",
        "hover:border-primary/40 hover:bg-card hover:shadow-sm",
        dense && "p-2",
      )}
    >
      <span className={cn("flex size-8 items-center justify-center rounded-lg ring-1", t.bg, t.text, t.ring)}>
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{action.title}</span>
          {action.estMinutes && (
            <span className="shrink-0 text-[10px] text-muted-foreground">{action.estMinutes}m</span>
          )}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{action.reason}</span>
      </span>
      <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function Chip({ action }: { action: CompassAction }) {
  const t = TONE_CLASSES[action.tone];
  const Icon = action.icon;
  return (
    <Link
      to={action.href}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 transition-all",
        "hover:scale-105 hover:shadow-sm animate-fade-in",
        t.bg, t.text, t.ring,
      )}
      title={action.reason}
    >
      <Icon className="size-3.5" />
      <span>{action.chipLabel}</span>
    </Link>
  );
}

function EmptyState({ s, dense }: { s: CompassSnapshot; dense?: boolean }) {
  return (
    <div className={cn("rounded-xl border border-dashed border-border/60 bg-muted/30 p-4 text-center", dense && "p-3")}>
      <Sparkles className="mx-auto mb-1.5 size-4 text-primary" />
      <p className="text-sm font-medium">{s.empty.title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{s.empty.body}</p>
    </div>
  );
}

function HeadBlock({ s, contextLine }: { s: CompassSnapshot; contextLine?: string }) {
  const MIcon = MOMENTUM_ICON[s.momentum];
  return (
    <div>
      {contextLine && (
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{contextLine}</p>
      )}
      <div className="flex items-center gap-2">
        <Compass className="size-4 text-primary" />
        <h3 className="text-sm font-semibold">{s.headline}</h3>
      </div>
      {s.subline && (
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{s.subline}</p>
      )}
      {s.ready && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MIcon className="size-3" />{s.momentum}
          </span>
          <span>Readiness {s.readiness}%{s.readinessDelta ? ` (${s.readinessDelta > 0 ? "+" : ""}${s.readinessDelta})` : ""}</span>
          <span>{s.todayMinutes}/{s.targetMinutes}m today</span>
          {s.streak > 0 && <span>{s.streak}-day streak</span>}
        </div>
      )}
    </div>
  );
}

export function LearningCompass({
  variant = "compact",
  className,
  contextLine,
  limit,
}: LearningCompassProps) {
  const s = useLearningCompass();
  const actions = typeof limit === "number" ? s.actions.slice(0, limit) : s.actions;

  // ── hero ────────────────────────────────────────────────────────────────
  if (variant === "hero") {
    return (
      <section
        className={cn(
          "relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-primary/5 via-card to-card p-5 animate-fade-in",
          className,
        )}
      >
        <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative">
          <HeadBlock s={s} contextLine={contextLine ?? "Learning compass"} />
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {actions.slice(0, 4).map((a) => <ActionRow key={a.id} action={a} />)}
            {!actions.length && <EmptyState s={s} />}
          </div>
          {s.prediction && s.ready && (
            <p className="mt-3 text-[11px] text-muted-foreground">
              Projected readiness in 7 days:{" "}
              <span className="font-medium text-foreground">{s.prediction.projectedReadiness}%</span>
              {" · Predicted score band "}
              <span className="font-medium text-foreground">{s.prediction.scoreLow}–{s.prediction.scoreHigh}%</span>
            </p>
          )}
        </div>
      </section>
    );
  }

  // ── compact / widget ────────────────────────────────────────────────────
  if (variant === "compact" || variant === "widget") {
    return (
      <div className={cn("rounded-xl border border-border/60 bg-card/70 p-3 animate-fade-in", className)}>
        <HeadBlock s={s} contextLine={contextLine} />
        <div className="mt-3 space-y-2">
          {actions.slice(0, 3).map((a) => <ActionRow key={a.id} action={a} dense />)}
          {!actions.length && <EmptyState s={s} dense />}
        </div>
      </div>
    );
  }

  // ── sidebar ─────────────────────────────────────────────────────────────
  if (variant === "sidebar") {
    return (
      <div className={cn("space-y-2 rounded-lg border border-border/50 bg-card/50 p-2.5", className)}>
        <div className="flex items-center gap-1.5 px-1">
          <Compass className="size-3.5 text-primary" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Next best</span>
        </div>
        {s.primary ? (
          <ActionRow action={s.primary} dense />
        ) : (
          <p className="px-1 text-xs text-muted-foreground">{s.empty.title}.</p>
        )}
        {actions.length > 1 && (
          <div className="flex flex-wrap gap-1 px-1 pt-1">
            {actions.slice(1, 4).map((a) => <Chip key={a.id} action={a} />)}
          </div>
        )}
      </div>
    );
  }

  // ── inline ──────────────────────────────────────────────────────────────
  if (variant === "inline") {
    if (!s.primary) return null;
    return (
      <Link
        to={s.primary.href}
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-sm transition-all",
          "hover:border-primary/40 hover:shadow-sm animate-fade-in",
          className,
        )}
      >
        <Compass className="size-4 text-primary" />
        <span className="font-medium">{s.primary.title}</span>
        <span className="text-xs text-muted-foreground">· {s.primary.reason}</span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>
    );
  }

  // ── dock (row of chips) ────────────────────────────────────────────────
  if (variant === "dock") {
    if (!actions.length) return null;
    return (
      <div className={cn("flex flex-wrap items-center gap-2 animate-fade-in", className)}>
        <Compass className="size-3.5 text-primary" />
        {actions.slice(0, limit ?? 5).map((a) => <Chip key={a.id} action={a} />)}
      </div>
    );
  }

  // ── floating ────────────────────────────────────────────────────────────
  if (variant === "floating") {
    if (!s.primary) return null;
    return (
      <div
        className={cn(
          "fixed bottom-20 right-4 z-40 w-[300px] rounded-xl border border-border/60 bg-background/95 p-3 shadow-lg backdrop-blur animate-fade-in",
          "sm:bottom-6",
          className,
        )}
      >
        <HeadBlock s={s} contextLine="Learning compass" />
        <div className="mt-2">
          <ActionRow action={s.primary} dense />
        </div>
      </div>
    );
  }

  return null;
}

/** Small helper for surfaces that want just the chips row. */
export function SmartChips({ limit = 4, className }: { limit?: number; className?: string }) {
  const s = useLearningCompass();
  if (!s.actions.length) return null;
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {s.actions.slice(0, limit).map((a) => <Chip key={a.id} action={a} />)}
    </div>
  );
}
