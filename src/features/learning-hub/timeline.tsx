import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Activity } from "lucide-react";

export type TimelineEvent = {
  id: string;
  title: string;
  subject?: string | null;
  source?: string | null;
  outcome?: string | null;
  occurred_at: string;
};

function fmtRel(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

function fmtDay(day: string) {
  const t = new Date().toISOString().slice(0, 10);
  if (day === t) return "Today";
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (day === y.toISOString().slice(0, 10)) return "Yesterday";
  return new Date(day + "T00:00:00").toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function LearningTimeline({ events }: { events: TimelineEvent[] }) {
  const [q, setQ] = useState("");

  const grouped = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = needle
      ? events.filter((e) =>
          [e.title, e.subject, e.source]
            .filter(Boolean)
            .some((s) => String(s).toLowerCase().includes(needle)),
        )
      : events;
    const map = new Map<string, TimelineEvent[]>();
    for (const e of filtered) {
      const day = e.occurred_at.slice(0, 10);
      const arr = map.get(day) ?? [];
      arr.push(e);
      map.set(day, arr);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [events, q]);

  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4 text-primary" /> Learning timeline
          </CardTitle>
          <div className="text-xs text-muted-foreground">
            {events.length} events
          </div>
        </div>
        <div className="relative">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search everything you've learned…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-8 h-9"
          />
        </div>
      </CardHeader>
      <CardContent>
        {grouped.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            No matching events. Try a different search.
          </p>
        ) : (
          <ScrollArea className="h-[420px] pr-3">
            <ol className="relative border-l border-border/60 ml-2 space-y-5">
              {grouped.map(([day, items]) => (
                <li key={day} className="ml-4">
                  <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-primary/70 ring-4 ring-primary/10" />
                  <div className="text-sm font-medium">{fmtDay(day)}</div>
                  <ul className="mt-2 space-y-1.5">
                    {items.map((e) => (
                      <li
                        key={e.id}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent/50 transition-colors"
                      >
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${outcomeColor(
                            e.outcome ?? e.source ?? "",
                          )}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium truncate">
                            {e.title}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {[e.subject, e.source]
                              .filter(Boolean)
                              .join(" · ")}{" "}
                            · {fmtRel(e.occurred_at)}
                          </div>
                        </div>
                        {e.source && (
                          <Badge variant="secondary" className="text-[10px]">
                            {e.source}
                          </Badge>
                        )}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

function outcomeColor(key: string) {
  const k = key.toLowerCase();
  if (k.includes("correct")) return "bg-emerald-500";
  if (k.includes("wrong")) return "bg-destructive";
  if (k.includes("skip")) return "bg-muted-foreground";
  if (k.includes("bookmark")) return "bg-amber-500";
  if (k.includes("mock")) return "bg-primary";
  if (k.includes("quiz")) return "bg-blue-500";
  if (k.includes("pyq")) return "bg-purple-500";
  return "bg-primary/60";
}
