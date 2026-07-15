/**
 * V8 — Section header primitive.
 *
 * One hierarchy for every page/section title so spacing, typography and
 * action alignment stay identical across the app. Additive: consumers
 * import it instead of hand-rolling `flex items-center justify-between`
 * wrappers.
 *
 * @example
 * <SectionHeader
 *   eyebrow="Mock tests"
 *   title="Attempt history"
 *   subtitle="Every mock you've completed this term"
 *   action={<Button size="sm">New mock</Button>}
 * />
 */
import type { ReactNode } from "react";
import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export type SectionHeaderProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  action?: ReactNode;
  badge?: ReactNode;
  contextChip?: ReactNode;
  help?: string;
  as?: "h1" | "h2" | "h3";
  className?: string;
  id?: string;
};

export function SectionHeader({
  title,
  subtitle,
  eyebrow,
  action,
  badge,
  contextChip,
  help,
  as: HeadingTag = "h2",
  className,
  id,
}: SectionHeaderProps) {
  return (
    <header
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <HeadingTag
            id={id}
            className={cn(
              "min-w-0 truncate font-semibold tracking-tight text-foreground",
              HeadingTag === "h1" && "text-2xl sm:text-3xl",
              HeadingTag === "h2" && "text-xl sm:text-2xl",
              HeadingTag === "h3" && "text-base sm:text-lg",
            )}
          >
            {title}
          </HeadingTag>
          {badge ? (
            typeof badge === "string" ? <Badge variant="secondary">{badge}</Badge> : badge
          ) : null}
          {contextChip ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
              {contextChip}
            </span>
          ) : null}
          {help ? (
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full"
                    aria-label={`About ${typeof title === "string" ? title : "this section"}`}
                  >
                    <HelpCircle className="h-4 w-4" aria-hidden />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{help}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : null}
        </div>
        {subtitle ? (
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </header>
  );
}
