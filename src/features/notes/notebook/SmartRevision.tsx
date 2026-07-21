import { Link } from "@tanstack/react-router";
import { AlarmClock, Flame, ScrollText, ArrowRight, HeartCrack, Sparkles } from "lucide-react";
import type { NotebookIndex, NotebookNote } from "./derive";
import { revisionBuckets, masteryPercent } from "./derive";

const BUCKETS: Array<{
  key: keyof ReturnType<typeof revisionBuckets>;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  tint: string;
  ink: string;
}> = [
  { key: "today",         label: "Today",           hint: "Due for review right now",         icon: AlarmClock, tint: "bg-emerald-50",  ink: "text-emerald-700" },
  { key: "tomorrow",      label: "Tomorrow",        hint: "Warm-ups for the next session",    icon: AlarmClock, tint: "bg-sky-50",      ink: "text-sky-700" },
  { key: "thisWeek",      label: "This week",       hint: "Everything due in the next 7 days",icon: ScrollText, tint: "bg-amber-50",    ink: "text-amber-700" },
  { key: "highPriority",  label: "High priority",   hint: "Weak mastery + not opened recently",icon: Flame,     tint: "bg-orange-50",   ink: "text-orange-700" },
  { key: "lowConfidence", label: "Low confidence",  hint: "Mastery under 45% — needs another pass", icon: HeartCrack, tint: "bg-rose-50", ink: "text-rose-700" },
  { key: "forgotten",     label: "Forgotten",       hint: "You haven't opened these in weeks",icon: Sparkles,   tint: "bg-violet-50",   ink: "text-violet-700" },
];

export function SmartRevision({ idx }: { idx: NotebookIndex }) {
  const buckets = revisionBuckets(idx.notes);
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50/60 via-white to-white p-6">
        <div className="text-xs uppercase tracking-[0.14em] text-canvas-ink/50">Smart revision</div>
        <h2 className="mt-1 text-2xl font-semibold text-canvas-ink">Adaptive, not just a due date</h2>
        <p className="mt-2 max-w-2xl text-sm text-canvas-ink/70">
          The notebook blends mastery, last-opened, confidence and revision history to decide what you should revise
          next — no manual scheduling required.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {BUCKETS.map((b) => {
          const list = buckets[b.key];
          const Icon = b.icon;
          return (
            <div key={b.key} className="rounded-2xl border border-canvas-line bg-white p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center justify-center size-8 rounded-xl ${b.tint} ${b.ink}`}><Icon className="size-4" /></span>
                  <div>
                    <div className="text-sm font-semibold text-canvas-ink">{b.label}</div>
                    <div className="text-[11px] text-canvas-ink/60">{b.hint}</div>
                  </div>
                </div>
                <div className="text-xs font-semibold text-canvas-ink/70 tabular-nums">{list.length}</div>
              </div>
              <div className="mt-3 space-y-1.5">
                {list.slice(0, 5).map((n: NotebookNote) => (
                  <Link
                    key={n.id}
                    to="/notes/$noteId"
                    params={{ noteId: n.id }}
                    search={{ mode: "revise" } as never}
                    className="flex items-center justify-between gap-3 rounded-xl border border-canvas-line/70 bg-canvas-cream/40 px-3 py-2 text-sm hover:border-emerald-200"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-canvas-ink">{n.title}</div>
                      <div className="text-[11px] text-canvas-ink/60">{n.subject || "General"} · {masteryPercent(n)}% mastery</div>
                    </div>
                    <ArrowRight className="size-4 text-canvas-ink/40" />
                  </Link>
                ))}
                {list.length === 0 && <div className="text-xs text-canvas-ink/50">Nothing here yet — keep studying.</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
