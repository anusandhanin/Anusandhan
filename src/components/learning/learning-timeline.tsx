/**
 * LearningTimeline — chronological, filterable, searchable list of
 * meaningful learning events. Caller supplies events derived from the
 * existing learning_events table.
 */
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { BookOpen, Brain, CheckCircle2, FileText, MessageCircle, Sparkles, Trophy, XCircle } from "lucide-react";

export type TimelineEventKind =
  | "opened_chapter" | "finished_notes" | "generated_flashcards"
  | "asked_raman" | "completed_quiz" | "reviewed_mistakes"
  | "mastered_concept" | "session_completed";

export interface TimelineEvent {
  id: string;
  at: number;
  kind: TimelineEventKind;
  title: string;
  detail?: string;
  href?: string;
}

const ICON: Record<TimelineEventKind, React.ComponentType<{ className?: string }>> = {
  opened_chapter: BookOpen,
  finished_notes: FileText,
  generated_flashcards: Sparkles,
  asked_raman: MessageCircle,
  completed_quiz: CheckCircle2,
  reviewed_mistakes: XCircle,
  mastered_concept: Trophy,
  session_completed: Brain,
};

export function LearningTimeline({ events, className }: { events: TimelineEvent[]; className?: string }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<TimelineEventKind | "all">("all");
  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return events
      .filter((e) => (kind === "all" || e.kind === kind) && (!ql || e.title.toLowerCase().includes(ql) || e.detail?.toLowerCase().includes(ql)))
      .sort((a, b) => b.at - a.at);
  }, [events, q, kind]);

  return (
    <section className={cn("rounded-2xl border bg-card p-5", className)}>
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="text-sm font-semibold">Learning timeline</div>
        <div className="flex items-center gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="h-8 w-40" />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as TimelineEventKind | "all")}
            className="h-8 rounded-md border bg-background px-2 text-xs"
            aria-label="Filter events"
          >
            <option value="all">All</option>
            {(Object.keys(ICON) as TimelineEventKind[]).map((k) => <option key={k} value={k}>{humanize(k)}</option>)}
          </select>
        </div>
      </div>
      <ol className="mt-3 space-y-2">
        {filtered.length === 0 && <li className="text-xs text-muted-foreground">Nothing here yet — your activity will appear.</li>}
        {filtered.map((e) => {
          const Icon = ICON[e.kind];
          const body = (
            <div className="flex items-start gap-3 rounded-lg border bg-background/50 p-3 hover:bg-background transition-colors">
              <Icon className="h-4 w-4 mt-0.5 text-primary shrink-0" aria-hidden />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{e.title}</div>
                {e.detail && <div className="text-xs text-muted-foreground truncate">{e.detail}</div>}
              </div>
              <time className="text-[11px] text-muted-foreground tabular-nums">{fmtAgo(e.at)}</time>
            </div>
          );
          return (
            <li key={e.id}>
              {e.href ? <a href={e.href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg">{body}</a> : body}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function humanize(k: string): string {
  return k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
function fmtAgo(t: number): string {
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60); if (m < 60) return `${m}m`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h`;
  const d = Math.round(h / 24); return `${d}d`;
}
