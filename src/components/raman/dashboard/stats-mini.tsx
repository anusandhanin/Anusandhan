/**
 * StatsMini — small cards. Mastery · Sessions · Flashcards · Accuracy · Consistency.
 * Just tabular numbers, no bars, no gradients.
 */
import { useRamanContext } from "@/lib/raman-context";

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 text-base font-heading font-bold tabular-nums">{value}</div>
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
    <div className="grid grid-cols-2 gap-6 sm:grid-cols-5">
      <Tile label="Mastery" value={`${Math.round(mastery?.avg_score ?? 0)}%`} />
      <Tile label="Sessions" value={String(p?.pyq?.sessions ?? 0)} />
      <Tile label="Flashcards" value={String(mastery?.active_concepts ?? 0)} />
      <Tile label="Accuracy" value={`${Math.round(p?.overall_accuracy ?? 0)}%`} />
      <Tile label="Consistency" value={`${consistency}%`} />
    </div>
  );
}
