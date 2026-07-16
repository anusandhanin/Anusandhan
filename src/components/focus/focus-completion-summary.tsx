/**
 * FocusCompletionSummary — post-session panel. Consumers render it
 * when Focus Mode exits and the engine returns drained metrics /
 * goal completion. Purely presentational; behaviour lives in the
 * caller.
 */
import { Sparkles, Timer, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/focus-mode/deep-focus-analytics";
import { cn } from "@/lib/utils";

interface Metric { label: string; value: string | number; }

interface Props {
  durationMs: number;
  metrics?: Metric[];
  achievements?: string[];
  goalMet?: boolean;
  onContinue?: () => void;
  onBreak?: () => void;
  onHome?: () => void;
  className?: string;
}

export function FocusCompletionSummary({
  durationMs, metrics = [], achievements = [], goalMet,
  onContinue, onBreak, onHome, className,
}: Props) {
  return (
    <section
      role="dialog" aria-labelledby="focus-complete-title"
      className={cn(
        "mx-auto max-w-lg rounded-2xl border bg-card p-6 text-card-foreground shadow-lg",
        className,
      )}
    >
      <header className="flex items-center gap-2 mb-4">
        <Trophy className="h-5 w-5 text-primary" aria-hidden />
        <h2 id="focus-complete-title" className="text-lg font-semibold">Focus Session Complete</h2>
      </header>
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
        <Timer className="h-4 w-4" aria-hidden />
        <span>Duration: <span className="text-foreground font-medium">{formatDuration(durationMs)}</span></span>
        {goalMet && <span className="ml-auto text-xs rounded-full bg-primary/10 text-primary px-2 py-0.5">Goal met</span>}
      </div>
      {metrics.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 mb-4">
          {metrics.map((m) => (
            <div key={m.label} className="rounded-lg border bg-background p-3 min-w-0">
              <dt className="text-xs text-muted-foreground truncate">{m.label}</dt>
              <dd className="text-lg font-semibold tabular-nums truncate">{m.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {achievements.length > 0 && (
        <ul className="mb-4 space-y-1">
          {achievements.map((a) => (
            <li key={a} className="flex items-center gap-2 text-sm">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden /> {a}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2 justify-end">
        {onHome     && <Button variant="ghost"   onClick={onHome}>Return Home</Button>}
        {onBreak    && <Button variant="outline" onClick={onBreak}>Take a Break</Button>}
        {onContinue && <Button                    onClick={onContinue}>Continue Learning</Button>}
      </div>
    </section>
  );
}
