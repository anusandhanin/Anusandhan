/**
 * StatsMini — small cards. Mastery · Sessions · Flashcards · Accuracy · Consistency.
 * Just tabular numbers, no bars, no gradients.
 */
import { useRamanContext } from "@/lib/raman-context";

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-3">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 text-base font-heading font-bold tabular-nums">{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground truncate">{hint}</div>}
    </div>
  );
}

export function StatsMini() {
  const { si } = useRamanContext();
  const p = si?.performance;
  const mastery = p?.mastery;
  const streak = p?.streak?.current ?? 0;
  const longest = p?.streak?.longest ?? 0;
  const consistency = longest > 0 ? Math.round(Math.min(100, (streak / Math.max(longest, 7)) * 100)) : 0;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      <Tile label="Mastery" value={`${Math.round(mastery?.avg_score ?? 0)}%`} hint={`${mastery?.mastered ?? 0} mastered`} />
      <Tile label="Sessions" value={String(p?.pyq?.sessions ?? 0)} hint="PYQ" />
      <Tile label="Flashcards" value={String(mastery?.active_concepts ?? 0)} hint="active" />
      <Tile label="Accuracy" value={`${Math.round(p?.overall_accuracy ?? 0)}%`} hint="overall" />
      <Tile label="Consistency" value={`${consistency}%`} hint={`${streak}d streak`} />
    </div>
  );
}
