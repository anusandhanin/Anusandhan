/**
 * Studio compat layer — API-compatible drop-in for the deprecated
 * `@/components/ui/page-primitives` barrel, re-implemented on the
 * canonical canvas primitives (PageCanvas, PageHero, Section, Surface,
 * PrimaryButton, GhostButton, EmptyState, Heading/Body/Caption,
 * CanvasSkeletonList). Studios import from here so page chrome renders
 * through the shared visual language while their large interactive
 * bodies (flashcard flip, quiz runner, notes editor) migrate
 * incrementally. Nothing else in the app should import this file.
 *
 * Motion: only fade / soft-scale, ≤200ms, `motion-reduce:` neutralised.
 */
import { ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { forwardRef, type ReactNode, type ComponentPropsWithoutRef, type ComponentType } from "react";
import { PageCanvas } from "./page";
import { PageHero } from "./hero";
import { Section as CanvasSection } from "./section";
import { PrimaryButton } from "./button";
import { EmptyState as CanvasEmptyState } from "./empty-state";
import { CanvasSkeletonList } from "./skeleton";
import { Heading, Body, Caption } from "./type";

/* ---------------------------------------------------------------- */
/* PageShell → wraps PageCanvas so the studio inherits warm chrome.  */
/* ---------------------------------------------------------------- */
export function PageShell({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <PageCanvas>
      <div className={`space-y-8 sm:space-y-10 ${className}`}>{children}</div>
    </PageCanvas>
  );
}

/* ---------------------------------------------------------------- */
/* PageHeader → PageHero with actions slot preserved.                */
/* ---------------------------------------------------------------- */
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
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
      <PageHero
        eyebrow={typeof eyebrow === "string" ? eyebrow : undefined}
        title={title}
        description={subtitle}
      />
      {actions && (
        <div className="shrink-0 flex items-center gap-2 pb-4">{actions}</div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Section → canvas Section; `tone="surface"` renders inside a       */
/* borderless tinted Surface for the same effect without a card ring.*/
/* ---------------------------------------------------------------- */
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
  const body =
    tone === "surface" ? (
      <div className="rounded-[24px] bg-canvas-bg-alt/60 p-5 sm:p-6">{children}</div>
    ) : (
      children
    );

  return (
    <CanvasSection
      title={typeof title === "string" ? title : undefined}
      aside={action}
      className={className}
    >
      {typeof title !== "string" && title ? (
        <Heading className="mb-4">{title}</Heading>
      ) : null}
      {body}
    </CanvasSection>
  );
}

/* ---------------------------------------------------------------- */
/* PrimaryAction / PrimaryActionLink → PrimaryButton family.         */
/* Inline `loading` keeps mutation feedback inside CTA buttons.      */
/* ---------------------------------------------------------------- */
type PrimaryActionBase = {
  children: ReactNode;
  loading?: boolean;
  icon?: ReactNode;
  size?: "md" | "lg";
  className?: string;
};

export const PrimaryAction = forwardRef<
  HTMLButtonElement,
  PrimaryActionBase & ComponentPropsWithoutRef<"button">
>(function PrimaryAction(
  { children, loading, icon, className = "", disabled, ...rest },
  ref,
) {
  return (
    <PrimaryButton
      // @ts-expect-error: forwarded button props
      ref={ref}
      disabled={disabled || loading}
      className={className}
      {...rest}
    >
      <span className="inline-flex items-center gap-2">
        {loading ? (
          <span
            aria-hidden
            className="size-4 rounded-full border-2 border-current border-r-transparent animate-spin motion-reduce:animate-none"
          />
        ) : (
          icon
        )}
        <span>{children}</span>
      </span>
    </PrimaryButton>
  );
});

export function PrimaryActionLink({
  to,
  children,
  icon,
  className = "",
  ...rest
}: PrimaryActionBase & { to: string } & Omit<
    ComponentPropsWithoutRef<typeof Link>,
    "to" | "className" | "children"
  >) {
  return (
    <Link
      to={to}
      className={`mk-btn-primary mk-press focus-ring-fx ${className}`}
      {...rest}
    >
      <span className="inline-flex items-center gap-2">
        {icon}
        <span>{children}</span>
      </span>
    </Link>
  );
}

/* ---------------------------------------------------------------- */
/* SecondaryAction → muted inline link, canvas typography.           */
/* ---------------------------------------------------------------- */
export function SecondaryAction({
  to,
  children,
  className = "",
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-1 text-sm font-medium text-canvas-ink/70 hover:text-canvas-ink transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/40 rounded-md ${className}`}
    >
      {children}
      <ChevronRight className="size-3.5" aria-hidden />
    </Link>
  );
}

/* ---------------------------------------------------------------- */
/* Disclosure → borderless summary/details on the warm canvas.       */
/* ---------------------------------------------------------------- */
export function Disclosure({
  label,
  hint,
  defaultOpen = false,
  children,
  className = "",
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
      className={`group rounded-[20px] bg-canvas-bg-alt/40 open:bg-canvas-bg-alt/70 transition-colors motion-reduce:transition-none ${className}`}
    >
      <summary className="list-none cursor-pointer select-none flex items-center justify-between gap-4 px-4 py-3.5 text-sm font-medium text-canvas-ink rounded-[20px] hover:bg-canvas-bg-alt/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/40">
        <span className="inline-flex items-center gap-2">
          {label}
          {hint && <Caption>{hint}</Caption>}
        </span>
        <ChevronRight
          aria-hidden
          className="size-4 text-canvas-ink/50 transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <div className="px-4 pb-5 pt-1 sm:px-5">{children}</div>
    </details>
  );
}

/* ---------------------------------------------------------------- */
/* ListRow → clean list row, no border ring.                         */
/* ---------------------------------------------------------------- */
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
        <div
          aria-hidden
          className="size-9 rounded-xl bg-canvas-bg-alt/70 grid place-items-center shrink-0 text-canvas-ink/70"
        >
          {icon}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-medium truncate text-canvas-ink">{title}</div>
        {meta && <Caption className="mt-0.5 truncate block">{meta}</Caption>}
      </div>
      {trailing && (
        <div className="shrink-0 text-sm text-canvas-ink/70">{trailing}</div>
      )}
      <ChevronRight className="size-4 text-canvas-ink/40 shrink-0" aria-hidden />
    </>
  );

  const cls =
    "flex items-center gap-3 py-3 -mx-2 px-2 rounded-xl transition-colors duration-150 ease-out hover:bg-canvas-bg-alt/60 active:bg-canvas-bg-alt/80 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/40";

  if (to) {
    return (
      <Link to={to} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${cls} w-full text-left min-h-11`}
    >
      {inner}
    </button>
  );
}

/* ---------------------------------------------------------------- */
/* EmptyState / LoadingState / ErrorState — canvas-tinted, warm,     */
/* API-compatible with the deprecated shape.                          */
/* ---------------------------------------------------------------- */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = "",
}: {
  icon?: ComponentType<{ className?: string }> | ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  const iconNode =
    Icon && typeof Icon === "function"
      ? (() => {
          const C = Icon as ComponentType<{ className?: string }>;
          return <C className="size-5" />;
        })()
      : (Icon as ReactNode | undefined);

  return (
    <div className={className}>
      <CanvasEmptyState
        title={typeof title === "string" ? title : String(title ?? "")}
        description={
          typeof description === "string" || description == null
            ? (description as string | undefined)
            : undefined
        }
        action={action}
        illustration={
          iconNode ? (
            <div
              aria-hidden
              className="size-12 rounded-2xl bg-canvas-bg-alt/70 grid place-items-center text-canvas-ink/70 mx-auto"
            >
              {iconNode}
            </div>
          ) : undefined
        }
      />
      {typeof description !== "string" && description ? (
        <Body className="mx-auto max-w-md text-center text-canvas-ink/70">
          {description}
        </Body>
      ) : null}
    </div>
  );
}

export function LoadingState({
  label = "Loading…",
  className = "",
}: {
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={className} role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      <CanvasSkeletonList rows={3} />
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description = "Please try again in a moment.",
  onRetry,
  className = "",
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div role="alert" className={`text-center py-10 space-y-3 ${className}`}>
      <Heading>{title}</Heading>
      <Body className="text-canvas-ink/70">{description}</Body>
      {onRetry && (
        <div className="pt-2">
          <PrimaryButton onClick={onRetry}>Try again</PrimaryButton>
        </div>
      )}
    </div>
  );
}
