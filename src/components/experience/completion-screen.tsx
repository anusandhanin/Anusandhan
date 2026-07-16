/**
 * Universal Completion Flow — shared UI primitive (RC1 Experience).
 *
 * Every learning activity ends the same way:
 *  - What was accomplished?
 *  - What improved?
 *  - What should happen next? (one recommended action)
 *
 * Modules mount `<CompletionScreen ... />` at the end of any activity.
 * No module rolls its own completion UI.
 */

import { messageForCompletion, type CompletionPayload } from "@/lib/experience/emotional-feedback";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { CheckCircle2, ArrowRight } from "lucide-react";

export interface CompletionNextAction {
  label: string;
  rationale?: string;
  to?: string;
  onClick?: () => void;
}

export interface CompletionScreenProps {
  payload: CompletionPayload;
  /** Optional facts summarising what happened (rendered as chips). */
  facts?: Array<{ label: string; value: string }>;
  /** Exactly one recommended next action — keep it focused. */
  nextAction?: CompletionNextAction;
  className?: string;
}

export function CompletionScreen({ payload, facts, nextAction, className }: CompletionScreenProps) {
  const msg = messageForCompletion(payload);
  const toneRing = {
    celebrate:   "ring-primary/40",
    acknowledge: "ring-primary/25",
    encourage:   "ring-accent/30",
    calm:        "ring-border",
  }[msg.tone];

  return (
    <section
      className={cn(
        "mx-auto max-w-xl rounded-2xl border bg-card p-8 text-card-foreground shadow-sm ring-1",
        toneRing, className,
      )}
      aria-labelledby="completion-headline"
    >
      <div className="flex items-center gap-3">
        <CheckCircle2 className="size-6 text-primary" aria-hidden />
        <h2 id="completion-headline" className="text-xl font-semibold tracking-tight">
          {msg.headline}
        </h2>
      </div>
      {msg.detail ? (
        <p className="mt-2 text-sm text-muted-foreground">{msg.detail}</p>
      ) : null}

      {facts && facts.length > 0 ? (
        <ul className="mt-6 flex flex-wrap gap-2">
          {facts.map((f, i) => (
            <li key={i} className="rounded-full border bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{f.value}</span>
              <span className="ml-1">{f.label}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {nextAction ? (
        <div className="mt-8 rounded-xl border bg-background p-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Suggested next</div>
          <div className="mt-1 flex items-start justify-between gap-4">
            <div>
              <div className="text-sm font-medium">{nextAction.label}</div>
              {nextAction.rationale ? (
                <div className="mt-1 text-xs text-muted-foreground">{nextAction.rationale}</div>
              ) : null}
            </div>
            {nextAction.to ? (
              <Link
                to={nextAction.to}
                className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Continue <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            ) : nextAction.onClick ? (
              <button
                type="button"
                onClick={nextAction.onClick}
                className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Continue <ArrowRight className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
