/**
 * WidgetFrame — shared dashboard widget shell.
 *
 * Every Raman dashboard widget mounts inside a WidgetFrame so that a
 * failure in one widget cannot take down the rest of the dashboard.
 * The frame provides:
 *   · An isolated <SectionErrorBoundary> per widget.
 *   · A consistent header (icon + title + optional action slot).
 *   · A <Suspense> fallback with a subtle skeleton for lazy widgets.
 *   · Motion-respecting entrance animation (via CSS in styles.css).
 */
import { Suspense, type ReactNode } from "react";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";
import type { LucideIcon } from "lucide-react";

export function WidgetFrame({
  title, icon: Icon, action, children, className = "", label,
}: {
  title?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  label: string;
}) {
  return (
    <section
      aria-label={title ?? label}
      className={`rounded-2xl border border-border/60 bg-card p-5 shadow-sm motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300 ${className}`}
    >
      {(title || action) && (
        <header className="mb-3 flex items-center gap-2">
          {Icon && <Icon className="size-4 text-primary" aria-hidden="true" />}
          {title && (
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
          )}
          {action && <div className="ml-auto">{action}</div>}
        </header>
      )}
      <SectionErrorBoundary label={label}>
        <Suspense fallback={<WidgetSkeleton />}>{children}</Suspense>
      </SectionErrorBoundary>
    </section>
  );
}

export function WidgetSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2" role="status" aria-live="polite" aria-label="Loading">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-3 rounded bg-muted animate-pulse" style={{ width: `${90 - i * 15}%` }} />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function WidgetEmpty({
  title, body, cta,
}: { title: string; body: string; cta?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border/60 p-4 text-center">
      <div className="text-sm font-semibold">{title}</div>
      <p className="mt-1 text-xs text-muted-foreground">{body}</p>
      {cta && <div className="mt-3">{cta}</div>}
    </div>
  );
}
