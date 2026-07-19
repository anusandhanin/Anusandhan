import { useMemo, useState } from "react";
import { CalendarClock } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";
import { buildRevisionQueue, groupByBucket, type RevisionBucket } from "./queue";
import { RevisionCardView } from "./revision-card";

const TABS: Array<{ id: RevisionBucket; label: string }> = [
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "overdue", label: "Overdue" },
  { id: "upcoming", label: "Upcoming" },
];

export function RevisionQueueSection({ data }: { data: LearningHubData }) {
  const cards = useMemo(() => buildRevisionQueue(data), [data]);
  const grouped = useMemo(() => groupByBucket(cards), [cards]);

  const defaultTab: RevisionBucket = grouped.overdue.length
    ? "overdue"
    : grouped.today.length
    ? "today"
    : "tomorrow";
  const [tab, setTab] = useState<RevisionBucket>(defaultTab);
  const list = grouped[tab];

  if (cards.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-primary" /> Today's revision
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Retention-scheduled cards. Start with what's most likely to slip.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {TABS.map((t) => {
          const count = grouped[t.id].length;
          const active = t.id === tab;
          const alert = t.id === "overdue" && count > 0;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`h-9 px-4 rounded-full text-sm inline-flex items-center gap-1.5 transition-colors ${
                active
                  ? "bg-primary text-primary-foreground"
                  : alert
                  ? "bg-red-500/10 text-red-600 hover:bg-red-500/15"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted"
              }`}
            >
              {t.label}
              <span
                className={`text-[10px] tabular-nums rounded-full px-1.5 min-w-[18px] text-center ${
                  active ? "bg-primary-foreground/25" : "bg-background/60"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 bg-muted/20 p-8 text-center text-sm text-muted-foreground">
          Nothing scheduled here. You're clear for this bucket.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {list.slice(0, 12).map((c) => (
            <RevisionCardView key={c.id} card={c} />
          ))}
        </div>
      )}
    </section>
  );
}
