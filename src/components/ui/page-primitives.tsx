import { ChevronRight, Loader2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { forwardRef, type ReactNode, type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Global design primitives — Phase 14 Production.
 *
 * Every page in the redesigned surfaces (Dashboard, AI Notes, Forms) uses
 * these to guarantee the same rhythm: Header → PrimaryAction → Content →
 * Secondary. No page invents its own layout.
 */

/* ------------------------------------------------------------------ */
/* PageShell                                                          */
/* ------------------------------------------------------------------ */
export function PageShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8",
        "py-6 sm:py-8 lg:py-10",
        "space-y-8 sm:space-y-10",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* PageHeader                                                         */
/* ------------------------------------------------------------------ */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-semibold mb-1.5">
            {eyebrow}
          </p>
        )}
        <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight leading-tight text-foreground">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground max-w-prose">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="shrink-0 flex items-center gap-2">{actions}</div>}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Section — the ONE container. No cards inside cards.                */
/* ------------------------------------------------------------------ */
export function Section({
  title,
  action,
  children,
  className,
  tone = "plain",
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  tone?: "plain" | "surface";
}) {
  return (
    <section
      className={cn(
        "space-y-4",
        tone === "surface" && "rounded-2xl bg-card border border-border/60 p-5 sm:p-6",
        className,
      )}
    >
      {(title || action) && (
        <div className="flex items-baseline justify-between gap-4">
          {title && (
            <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
              {title}
            </h2>
          )}
          {action && <div className="text-sm text-muted-foreground">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* PrimaryAction — the single, high-emphasis CTA per page             */
/* ------------------------------------------------------------------ */
type PrimaryActionBase = {
  children: ReactNode;
  loading?: boolean;
  icon?: ReactNode;
  size?: "md" | "lg";
  className?: string;
};

const primaryActionClasses = (size: "md" | "lg", extra?: string) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-medium",
    "bg-brand text-brand-foreground",
    "hover:opacity-95 active:opacity-90",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:opacity-50 disabled:pointer-events-none",
    "transition-opacity motion-reduce:transition-none",
    size === "lg" ? "h-12 px-6 text-[15px]" : "h-10 px-5 text-sm",
    extra,
  );

export const PrimaryAction = forwardRef<
  HTMLButtonElement,
  PrimaryActionBase & ComponentPropsWithoutRef<"button">
>(function PrimaryAction(
  { children, loading, icon, size = "md", className, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={primaryActionClasses(size, className)}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      <span>{children}</span>
    </button>
  );
});

export function PrimaryActionLink({
  to,
  children,
  icon,
  size = "md",
  className,
  ...rest
}: PrimaryActionBase & { to: string } & Omit<ComponentPropsWithoutRef<typeof Link>, "to" | "className" | "children">) {
  return (
    <Link to={to} className={primaryActionClasses(size, className)} {...rest}>
      {icon}
      <span>{children}</span>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* SecondaryAction — muted, inline text link style                     */
/* ------------------------------------------------------------------ */
export function SecondaryAction({
  to,
  children,
  className,
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors",
        className,
      )}
    >
      {children}
      <ChevronRight className="size-3.5" />
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Disclosure — progressive disclosure primitive                       */
/* ------------------------------------------------------------------ */
export function Disclosure({
  label,
  hint,
  defaultOpen = false,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details
      open={defaultOpen}
      className={cn(
        "group rounded-2xl border border-border/60 bg-transparent",
        "open:bg-card/40",
        "transition-colors",
        className,
      )}
    >
      <summary
        className={cn(
          "list-none cursor-pointer select-none",
          "flex items-center justify-between gap-4 px-4 py-3.5",
          "text-sm font-medium text-foreground",
          "hover:bg-muted/40 rounded-2xl transition-colors",
        )}
      >
        <span className="inline-flex items-center gap-2">
          {label}
          {hint && (
            <span className="text-xs text-muted-foreground font-normal">{hint}</span>
          )}
        </span>
        <ChevronRight className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-90" />
      </summary>
      <div className="px-4 pb-5 pt-1 sm:px-5">{children}</div>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* ListRow — minimal metadata list row (title + one meta line)         */
/* ------------------------------------------------------------------ */
export function ListRow({
  to,
  onClick,
  icon,
  title,
  meta,
  trailing,
}: {
  to?: string;
  onClick?: () => void;
  icon?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
}) {
  const inner = (
    <>
      {icon && (
        <div className="size-9 rounded-xl bg-muted/60 grid place-items-center shrink-0 text-muted-foreground">
          {icon}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-medium truncate text-foreground">{title}</div>
        {meta && (
          <div className="text-xs text-muted-foreground mt-0.5 truncate">{meta}</div>
        )}
      </div>
      {trailing && <div className="shrink-0 text-sm text-muted-foreground">{trailing}</div>}
      <ChevronRight className="size-4 text-muted-foreground/60 shrink-0" />
    </>
  );

  const cls =
    "flex items-center gap-3 py-3 -mx-2 px-2 rounded-xl transition-colors duration-150 ease-out hover:bg-muted/40 active:bg-muted/60 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
  if (to) {
    return (
      <Link to={to} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cn(cls, "w-full text-left")}>
      {inner}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* EmptyState / LoadingState / ErrorState                              */
/* ------------------------------------------------------------------ */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="text-center py-14 px-6">
      {icon && (
        <div className="mx-auto mb-4 size-11 rounded-2xl bg-muted/60 grid place-items-center text-muted-foreground">
          {icon}
        </div>
      )}
      <h3 className="font-heading text-base font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-14 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin motion-reduce:hidden" />
      <span>{label}…</span>
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description,
  onRetry,
}: {
  title?: ReactNode;
  description?: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div className="text-center py-14 px-6">
      <h3 className="font-heading text-base font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 h-10 px-4 rounded-full border border-border text-sm font-medium hover:bg-muted/40 transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  );
}
