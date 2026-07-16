/**
 * FocusSessionTimeline — study-diary of recent Focus sessions.
 * Client-only; reads from the shared `deep-focus-analytics` store.
 */
import { useMemo, useState } from "react";
import { listSessions, formatDuration, type DeepFocusSession, type FocusModule } from "@/lib/focus-mode/deep-focus-analytics";
import { cn } from "@/lib/utils";

interface Props { className?: string; limit?: number; }

const MODULES: Array<FocusModule | "all"> = [
  "all", "quiz", "mock", "tutor", "notes", "flashcards", "mindmap", "pdf", "revision", "pomodoro", "reader", "generic",
];

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function fmtDay(iso: string) {
  return new Date(iso).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}

export function FocusSessionTimeline({ className, limit = 50 }: Props) {
  const [module, setModule] = useState<FocusModule | "all">("all");
  const [status, setStatus] = useState<"all" | "completed" | "interrupted">("all");

  const rows = useMemo(() => {
    let list: DeepFocusSession[] = listSessions().slice().reverse();
    if (module !== "all") list = list.filter((r) => r.module === module);
    if (status !== "all") list = list.filter((r) => r.interrupted === (status === "interrupted"));
    return list.slice(0, limit);
  }, [module, status, limit]);

  const grouped = useMemo(() => {
    const map = new Map<string, DeepFocusSession[]>();
    for (const r of rows) {
      const key = fmtDay(r.ended_at);
      const arr = map.get(key) ?? []; arr.push(r); map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [rows]);

  return (
    <section aria-label="Focus history" className={cn("rounded-2xl border bg-card p-4", className)}>
      <header className="flex flex-wrap items-center gap-2 mb-3">
        <h3 className="text-sm font-semibold mr-auto">Focus History</h3>
        <select
          aria-label="Filter by module" value={module}
          onChange={(e) => setModule(e.target.value as FocusModule | "all")}
          className="text-xs rounded-md border bg-background px-2 py-1"
        >
          {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select
          aria-label="Filter by status" value={status}
          onChange={(e) => setStatus(e.target.value as "all" | "completed" | "interrupted")}
          className="text-xs rounded-md border bg-background px-2 py-1"
        >
          <option value="all">all</option>
          <option value="completed">completed</option>
          <option value="interrupted">interrupted</option>
        </select>
      </header>
      {grouped.length === 0 ? (
        <p className="text-sm text-muted-foreground">No focus sessions yet. Enter Focus Mode to start your study diary.</p>
      ) : (
        <ol className="space-y-3">
          {grouped.map(([day, items]) => (
            <li key={day}>
              <p className="text-xs font-medium text-muted-foreground mb-1">{day}</p>
              <ul className="divide-y">
                {items.map((r) => (
                  <li key={r.id} className="py-2 flex items-center gap-3">
                    <span className="text-sm tabular-nums text-muted-foreground w-28 shrink-0">
                      {fmtTime(r.started_at)}–{fmtTime(r.ended_at)}
                    </span>
                    <span className="text-sm capitalize flex-1">{r.module}</span>
                    <span className="text-sm tabular-nums">{formatDuration(r.duration_ms)}</span>
                    <span className={cn(
                      "text-[11px] rounded-full px-2 py-0.5",
                      r.interrupted ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
                    )}>
                      {r.interrupted ? "interrupted" : "completed"}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
