/**
 * One-line personalization strip: "Continue Environmental Chemistry",
 * "Last conversation: Acid Rain", etc. Renders nothing when empty so the
 * hero can stay clean for new users.
 */
import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface StudioContextLineProps {
  /** Prefix ("Continue", "Last conversation", "Weakest branch"). */
  prefix?: string;
  /** Highlighted subject or entity. */
  value?: ReactNode;
  /** Optional trailing action node (link, button). */
  action?: ReactNode;
  /** Icon override. */
  icon?: ReactNode;
  className?: string;
}

export function StudioContextLine({ prefix, value, action, icon, className }: StudioContextLineProps) {
  if (!value) return null;
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full bg-primary/8 px-3 py-1 text-xs text-foreground/80",
        className,
      )}
    >
      <span className="text-primary">{icon ?? <Sparkles className="h-3.5 w-3.5" />}</span>
      {prefix ? <span className="text-muted-foreground">{prefix}</span> : null}
      <span className="font-medium text-foreground">{value}</span>
      {action ? <span className="ml-1">{action}</span> : null}
    </div>
  );
}
