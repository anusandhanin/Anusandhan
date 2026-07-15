/**
 * ContextualEmpty — every empty screen becomes useful.
 *
 * Phase 3 pattern. One title, one supporting sentence, one primary CTA
 * that answers "what can I do right now?". Optional secondary CTA.
 * Reuses design tokens and shadcn Button semantics without dragging in
 * shadcn — kept lightweight so any surface can drop it in.
 */
import { ArrowRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface Action {
  label: string;
  onClick?: () => void;
  href?: string;
}

interface Props {
  icon?: LucideIcon;
  title: string;
  description: string;
  primary?: Action;
  secondary?: Action;
  className?: string;
}

export function ContextualEmpty({
  icon: Icon,
  title,
  description,
  primary,
  secondary,
  className,
}: Props) {
  return (
    <section
      className={cn(
        "mx-auto flex max-w-md flex-col items-center rounded-2xl border bg-card p-6 text-center animate-fade-in",
        className,
      )}
    >
      {Icon && (
        <span
          aria-hidden
          className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary"
        >
          <Icon className="h-5 w-5" />
        </span>
      )}
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>

      {(primary || secondary) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {primary && <PrimaryAction {...primary} />}
          {secondary && <SecondaryAction {...secondary} />}
        </div>
      )}
    </section>
  );
}

function PrimaryAction({ label, onClick, href }: Action) {
  const cls =
    "inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:scale-[1.02] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  if (href) {
    return (
      <a href={href} className={cls}>
        {label} <ArrowRight className="h-4 w-4" aria-hidden />
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {label} <ArrowRight className="h-4 w-4" aria-hidden />
    </button>
  );
}

function SecondaryAction({ label, onClick, href }: Action) {
  const cls =
    "inline-flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  if (href) return <a href={href} className={cls}>{label}</a>;
  return <button type="button" onClick={onClick} className={cls}>{label}</button>;
}
