import { Check, Circle, Clock } from "lucide-react";
import type { ChapterJourney } from "./types";

export function ChapterJourneyCard({ journey }: { journey: ChapterJourney }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">
            {journey.subject ?? "Chapter"}
          </div>
          <div className="font-semibold text-base truncate">{journey.chapterLabel}</div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs text-muted-foreground">Mastery</div>
          <div className="text-lg font-semibold tabular-nums">{journey.mastery}%</div>
        </div>
      </div>

      <div className="mt-4">
        <Stepper stages={journey.stages} />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
        <Metric label="Completion" value={`${journey.completion}%`} />
        <Metric label="Confidence" value={`${journey.confidence}%`} />
        <Metric
          label="Remaining"
          value={
            journey.estimatedMinutesRemaining
              ? `${journey.estimatedMinutesRemaining} min`
              : "—"
          }
          icon={Clock}
        />
      </div>
    </div>
  );
}

function Stepper({ stages }: { stages: ChapterJourney["stages"] }) {
  return (
    <ol className="flex items-center gap-1 overflow-x-auto no-scrollbar">
      {stages.map((s, i) => {
        const dotColor = s.done
          ? "bg-emerald-500 text-white"
          : s.active
          ? "bg-primary text-primary-foreground ring-4 ring-primary/15"
          : "bg-muted text-muted-foreground";
        return (
          <li key={s.id} className="flex items-center gap-1 shrink-0" title={s.label}>
            <div
              className={`h-6 w-6 rounded-full inline-flex items-center justify-center text-[10px] ${dotColor}`}
            >
              {s.done ? <Check className="h-3 w-3" /> : <Circle className="h-2 w-2 fill-current" />}
            </div>
            <span
              className={`text-[11px] whitespace-nowrap ${
                s.active
                  ? "font-medium text-foreground"
                  : s.done
                  ? "text-muted-foreground"
                  : "text-muted-foreground/70"
              }`}
            >
              {s.label}
            </span>
            {i < stages.length - 1 && (
              <span
                className={`h-px w-4 ${s.done ? "bg-emerald-400" : "bg-border"} mx-1`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon?: typeof Clock;
}) {
  return (
    <div className="rounded-lg bg-muted/40 px-2.5 py-2">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
        {Icon && <Icon className="h-3 w-3" />}
        {label}
      </div>
      <div className="text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}
