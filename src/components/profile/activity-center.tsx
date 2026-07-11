import { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Activity, BookOpen, Sparkles, Trophy, Users, Award, Crown,
  GraduationCap, Search, Pin, ChevronRight, Flame,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

type Category =
  | "Learning" | "Raman" | "Exam Hub" | "Community"
  | "Invite Friends" | "Achievements" | "Certificates" | "Premium" | "System";

type TimelineEvent = {
  id: string;
  category: Category;
  title: string;
  description?: string;
  occurredAt: string; // ISO
  icon: React.ComponentType<{ className?: string }>;
  cta?: { label: string; to: string };
  pinned?: boolean;
};

const FILTERS: (Category | "All")[] = [
  "All", "Learning", "Raman", "Exam Hub", "Community",
  "Invite Friends", "Achievements", "Certificates", "Premium", "System",
];

const FILTER_STORAGE_KEY = "anu.activity.filter";

const CATEGORY_ICON: Record<Category, React.ComponentType<{ className?: string }>> = {
  "Learning": BookOpen,
  "Raman": Sparkles,
  "Exam Hub": GraduationCap,
  "Community": Users,
  "Invite Friends": Award,
  "Achievements": Trophy,
  "Certificates": Trophy,
  "Premium": Crown,
  "System": Activity,
};

function bucket(iso: string): "Today" | "Yesterday" | "This Week" | "Earlier" {
  const now = new Date();
  const d = new Date(iso);
  const day = 24 * 60 * 60 * 1000;
  const diff = now.getTime() - d.getTime();
  const sameDay = now.toDateString() === d.toDateString();
  if (sameDay) return "Today";
  const yesterday = new Date(now.getTime() - day);
  if (yesterday.toDateString() === d.toDateString()) return "Yesterday";
  if (diff < 7 * day) return "This Week";
  return "Earlier";
}

export function ActivityCenter({ limit = 30 }: { limit?: number }) {
  const { user } = useAuth();
  const [filter, setFilter] = useState<Category | "All">("All");
  const [search, setSearch] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(FILTER_STORAGE_KEY) as Category | "All" | null;
      if (saved && FILTERS.includes(saved)) setFilter(saved);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(FILTER_STORAGE_KEY, filter); } catch { /* ignore */ }
  }, [filter]);

  const { data: events = [] } = useQuery({
    queryKey: ["activity-center", user?.id, limit],
    enabled: !!user,
    queryFn: async (): Promise<TimelineEvent[]> => {
      const uid = user!.id;
      const [learning, xp, referral, celebration] = await Promise.all([
        supabase.from("learning_events")
          .select("id, event_type, subject, chapter, occurred_at, outcome")
          .eq("user_id", uid).order("occurred_at", { ascending: false }).limit(limit),
        supabase.from("xp_events")
          .select("id, source, amount, created_at")
          .eq("user_id", uid).order("created_at", { ascending: false }).limit(limit),
        supabase.from("referral_events")
          .select("id, event_type, created_at, metadata")
          .eq("user_id", uid).order("created_at", { ascending: false }).limit(limit),
        supabase.from("celebration_events")
          .select("id, kind, created_at, payload")
          .eq("user_id", uid).order("created_at", { ascending: false }).limit(limit),
      ]);

      const items: TimelineEvent[] = [];
      for (const r of learning.data ?? []) {
        items.push({
          id: `l-${r.id}`,
          category: "Learning",
          title: r.event_type?.replace(/_/g, " ") ?? "Learning event",
          description: [r.subject, r.chapter].filter(Boolean).join(" · ") || undefined,
          occurredAt: r.occurred_at,
          icon: BookOpen,
          cta: { label: "Resume Learning", to: "/classroom" },
        });
      }
      for (const r of xp.data ?? []) {
        items.push({
          id: `x-${r.id}`,
          category: "Achievements",
          title: `+${r.amount} XP`,
          description: r.source ?? undefined,
          occurredAt: r.created_at,
          icon: Flame,
        });
      }
      for (const r of referral.data ?? []) {
        items.push({
          id: `r-${r.id}`,
          category: "Invite Friends",
          title: r.event_type?.replace(/_/g, " ") ?? "Referral event",
          occurredAt: r.created_at,
          icon: Award,
          cta: { label: "View Referrals", to: "/referrals" },
        });
      }
      for (const r of celebration.data ?? []) {
        items.push({
          id: `c-${r.id}`,
          category: "Achievements",
          title: r.kind?.replace(/_/g, " ") ?? "Celebration",
          occurredAt: r.created_at,
          icon: Trophy,
          cta: { label: "View Achievements", to: "/achievements" },
        });
      }
      return items.sort((a, b) => +new Date(b.occurredAt) - +new Date(a.occurredAt));
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (filter !== "All" && e.category !== filter) return false;
      if (!q) return true;
      return (e.title + " " + (e.description ?? "")).toLowerCase().includes(q);
    });
  }, [events, filter, search]);

  const pinned = useMemo(() => filtered.filter((e) => e.pinned), [filtered]);
  const grouped = useMemo(() => {
    const g: Record<string, TimelineEvent[]> = { Today: [], Yesterday: [], "This Week": [], Earlier: [] };
    for (const e of filtered) if (!e.pinned) g[bucket(e.occurredAt)].push(e);
    return g;
  }, [filtered]);

  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="size-5 text-muted-foreground shrink-0" />
          <div className="font-heading font-extrabold text-lg truncate">Activity Center</div>
        </div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold shrink-0">Timeline</div>
      </div>

      {/* Search */}
      <div className="relative mb-3">
        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search your activity…"
          className="w-full h-10 rounded-2xl border border-border bg-background pl-9 pr-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Search activity"
        />
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
        {FILTERS.map((f) => {
          const Icon = f === "All" ? Activity : CATEGORY_ICON[f];
          const active = filter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`shrink-0 h-8 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition ${
                active ? "bg-foreground text-background border-foreground" : "bg-background border-border text-muted-foreground hover:text-foreground"
              }`}
              aria-pressed={active}
            >
              <Icon className="size-3.5" />
              {f}
            </button>
          );
        })}
      </div>

      {/* Pinned */}
      {pinned.length > 0 && (
        <div className="mb-4 space-y-2">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold flex items-center gap-1">
            <Pin className="size-3" /> Pinned
          </div>
          {pinned.map((e) => <EventRow key={e.id} event={e} />)}
        </div>
      )}

      {/* Timeline */}
      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">
          No activity yet. Keep learning — your journey will appear here.
        </p>
      ) : (
        <div className="space-y-5">
          {(["Today", "Yesterday", "This Week", "Earlier"] as const).map((b) =>
            grouped[b].length > 0 ? (
              <div key={b}>
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">{b}</div>
                <ol className="relative ml-1 border-l border-border space-y-3">
                  {grouped[b].map((e) => (
                    <li key={e.id} className="pl-4 relative">
                      <span className="absolute -left-[5px] top-2 size-2.5 rounded-full bg-foreground" />
                      <EventRow event={e} />
                    </li>
                  ))}
                </ol>
              </div>
            ) : null,
          )}
        </div>
      )}
    </section>
  );
}

function EventRow({ event: e }: { event: TimelineEvent }) {
  const Icon = e.icon;
  const when = new Date(e.occurredAt).toLocaleString(undefined, {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 items-center rounded-2xl border border-border bg-background/60 p-3">
      <div className="size-8 rounded-xl bg-muted grid place-items-center shrink-0">
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold capitalize truncate">{e.title}</div>
        <div className="text-[11px] text-muted-foreground truncate">
          {e.description ? `${e.description} · ` : ""}{e.category} · {when}
        </div>
      </div>
      {e.cta ? (
        <Link
          to={e.cta.to}
          className="shrink-0 text-xs font-semibold text-foreground hover:underline flex items-center gap-1"
        >
          {e.cta.label} <ChevronRight className="size-3" />
        </Link>
      ) : null}
    </div>
  );
}
