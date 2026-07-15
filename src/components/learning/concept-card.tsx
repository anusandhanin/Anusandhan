/**
 * ConceptCard — universal lightweight concept card. Reads from the
 * existing Learning Graph and renders a calm, readable summary that any
 * surface (Reader, Quiz review, Flashcards, PYQs, Mind Maps, Concept
 * Pages) can drop in.
 *
 * Pure presentation. No feature logic, no new state.
 */
import { Clock, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { getConcept, relatedConcepts, recommend } from "@/lib/learning-graph";
import { ConceptStrengthBadge } from "./concept-strength-badge";
import { cn } from "@/lib/utils";

function humanize(k: string) {
  return k.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function relativeTime(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "yesterday";
  return `${d} days ago`;
}

const STRENGTH_PCT: Record<string, number> = {
  unknown: 0, weak: 20, shaky: 40, steady: 60, strong: 80, mastered: 100,
};

export function ConceptCard({
  conceptId,
  title,
  className,
  compact = false,
}: {
  conceptId: string;
  title?: string;
  className?: string;
  compact?: boolean;
}) {
  const node = getConcept(conceptId);
  const related = useMemo(() => relatedConcepts(conceptId, 3), [conceptId]);
  const rec = useMemo(() => recommend(3).find((r) => r.conceptId === conceptId) ?? recommend(1)[0], [conceptId]);
  const label = title ?? humanize(conceptId);
  const strength = node?.strength ?? "unknown";
  const pct = STRENGTH_PCT[strength] ?? 0;

  return (
    <article
      className={cn(
        "rounded-2xl border bg-card p-4 shadow-sm transition-colors",
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-foreground">{label}</h3>
          {node?.lastSeenAt && (
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Clock className="h-3 w-3" aria-hidden />
              Last practiced {relativeTime(node.lastSeenAt)}
            </p>
          )}
        </div>
        <ConceptStrengthBadge strength={strength} />
      </header>

      <div className="mt-3">
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Concept strength"
        >
          <div
            className={cn(
              "h-full rounded-full transition-all",
              strength === "weak" && "bg-destructive",
              strength === "shaky" && "bg-amber-500",
              strength === "steady" && "bg-sky-500",
              (strength === "strong" || strength === "mastered") && "bg-emerald-500",
              strength === "unknown" && "bg-muted-foreground/40",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {!compact && rec && (
        <div className="mt-3 rounded-lg border bg-muted/40 p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
            Next: {surfaceLabel(rec.surface)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{rec.reason}</p>
        </div>
      )}

      {!compact && related.length > 0 && (
        <div className="mt-3">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Related concepts</div>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {related.map((r) => (
              <li key={r.conceptId}>
                <span className="inline-flex items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-[11px] text-foreground">
                  <ConceptStrengthBadge strength={r.strength} showLabel={false} className="border-0 bg-transparent px-0" />
                  {humanize(r.conceptId)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

function surfaceLabel(s: string): string {
  switch (s) {
    case "reader": return "Continue reading";
    case "flashcards": return "Review flashcards";
    case "quiz": return "Take a short quiz";
    case "pyq": return "Practice PYQs";
    case "mock": return "Attempt a mock";
    case "revision": return "Revisit this concept";
    default: return "Continue learning";
  }
}
