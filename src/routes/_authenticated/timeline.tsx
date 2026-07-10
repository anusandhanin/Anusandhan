/**
 * V7.9 Learning Timeline & Replay.
 *
 * Chronological, filterable, replayable story of the student's learning
 * derived entirely from `learning_events` (no duplicate storage). The
 * timeline is a pure visualization over the Learning Memory event stream.
 *
 *   Left   — filters (date range, subject, event type)
 *   Center — grouped-by-day journey feed with rich event cards
 *   Right  — Replay Inspector for the selected event
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen, Brain, Sparkles, Target, Layers, PenTool, Network,
  MessageCircle, FileText, Trophy, Filter, Search, Clock,
  Flame, TrendingUp, CheckCircle2, Compass,
} from "lucide-react";
import {
  listTimelineEvents, computeStats, groupByDay,
  TIMELINE_TYPE_LABEL,
  type TimelineEvent, type TimelineEventType, type TimelineFilters,
} from "@/lib/timeline/service";

export const Route = createFileRoute("/_authenticated/timeline")({
  head: () => ({ meta: [
    { title: "Learning Timeline — Anusandhan" },
    { name: "description", content: "Replayable story of everything you've learned." },
  ] }),
  component: TimelinePage,
});

const ICONS: Partial<Record<TimelineEventType, typeof BookOpen>> = {
  study_session: Clock,
  concept_learned: BookOpen,
  concept_mastered: CheckCircle2,
  quiz_completed: Target,
  flashcards_reviewed: Layers,
  mindmap_generated: Network,
  whiteboard_edited: PenTool,
  raman_conversation: MessageCircle,
  note_created: FileText,
  pdf_read: FileText,
  mock_test_completed: Trophy,
  weak_topic_identified: Flame,
  weak_topic_improved: TrendingUp,
  achievement_earned: Trophy,
  recommendation_followed: Sparkles,
  goal_completed: Trophy,
  mission_completed: Trophy,
  other: Sparkles,
};

const ALL_TYPES: TimelineEventType[] = [
  "study_session", "concept_learned", "concept_mastered", "quiz_completed",
  "flashcards_reviewed", "raman_conversation", "note_created", "pdf_read",
  "mindmap_generated", "whiteboard_edited", "mock_test_completed",
  "weak_topic_identified", "weak_topic_improved", "achievement_earned",
];

function TimelinePage() {
  const [subject, setSubject] = useState<string | null>(null);
  const [types, setTypes] = useState<Set<TimelineEventType>>(new Set());
  const [rangeDays, setRangeDays] = useState<number>(30);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filters: TimelineFilters = useMemo(() => ({
    subject: subject ?? undefined,
    types: types.size ? [...types] : undefined,
    since: rangeDays > 0 ? new Date(Date.now() - rangeDays * 86_400_000).toISOString() : undefined,
    search: search.trim() || undefined,
  }), [subject, types, rangeDays, search]);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["timeline", filters],
    queryFn: () => listTimelineEvents(filters, 500),
    staleTime: 60_000,
  });

  const stats = useMemo(() => computeStats(events), [events]);
  const groups = useMemo(() => groupByDay(events), [events]);
  const selected = useMemo(() => events.find(e => e.id === selectedId) ?? null, [events, selectedId]);

  const toggleType = (t: TimelineEventType) => {
    setTypes(prev => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t); else next.add(t);
      return next;
    });
  };

  return (
    <div className="flex h-full w-full flex-col bg-neutral-50 dark:bg-neutral-950">
      {/* Header */}
      <header className="border-b border-neutral-200 bg-white/80 px-6 py-4 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/80">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              <Compass className="h-3.5 w-3.5" /> Learning Operating System
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
              Your Learning Timeline
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">
              A replayable story of what you've learned, when, and how you've improved — assembled from every study session, quiz, flashcard, mind map and Raman conversation.
            </p>
          </div>
          <StatStrip stats={stats} />
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Left filters */}
        <aside className="w-64 shrink-0 space-y-4 overflow-y-auto border-r border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <FilterGroup icon={Search} label="Search">
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Concept, chapter, topic…"
              className="w-full rounded-md border border-neutral-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-blue-400 dark:border-neutral-700 dark:bg-neutral-950" />
          </FilterGroup>

          <FilterGroup icon={Clock} label="Date range">
            <div className="grid grid-cols-4 gap-1">
              {[7, 30, 90, 0].map(d => (
                <button key={d} onClick={() => setRangeDays(d)}
                  className={`rounded px-2 py-1 text-xs ${rangeDays === d
                    ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                    : "border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"}`}>
                  {d === 0 ? "All" : `${d}d`}
                </button>
              ))}
            </div>
          </FilterGroup>

          {stats.subjects.length > 0 && (
            <FilterGroup icon={Brain} label="Subject">
              <div className="space-y-1">
                <button onClick={() => setSubject(null)}
                  className={`w-full rounded px-2 py-1 text-left text-xs ${subject === null
                    ? "bg-neutral-100 font-medium text-neutral-900 dark:bg-neutral-800 dark:text-neutral-50"
                    : "text-neutral-600 hover:bg-neutral-50 dark:text-neutral-400 dark:hover:bg-neutral-800/60"}`}>
                  All subjects
                </button>
                {stats.subjects.map(s => (
                  <button key={s} onClick={() => setSubject(s)}
                    className={`w-full rounded px-2 py-1 text-left text-xs ${subject === s
                      ? "bg-neutral-100 font-medium text-neutral-900 dark:bg-neutral-800 dark:text-neutral-50"
                      : "text-neutral-600 hover:bg-neutral-50 dark:text-neutral-400 dark:hover:bg-neutral-800/60"}`}>
                    {s}
                  </button>
                ))}
              </div>
            </FilterGroup>
          )}

          <FilterGroup icon={Filter} label="Event type">
            <div className="flex flex-wrap gap-1">
              {ALL_TYPES.map(t => {
                const active = types.has(t);
                return (
                  <button key={t} onClick={() => toggleType(t)}
                    className={`rounded-full border px-2 py-0.5 text-[11px] ${active
                      ? "border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                      : "border-neutral-200 text-neutral-600 hover:border-neutral-300 dark:border-neutral-700 dark:text-neutral-400"}`}>
                    {TIMELINE_TYPE_LABEL[t]}
                  </button>
                );
              })}
            </div>
          </FilterGroup>
        </aside>

        {/* Center feed */}
        <main className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="text-sm text-neutral-500">Loading your learning journey…</div>
          ) : groups.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="mx-auto max-w-3xl space-y-8">
              {groups.map(({ day, events }) => (
                <section key={day}>
                  <div className="sticky top-0 z-10 -mx-1 mb-3 flex items-center gap-3 bg-neutral-50/90 px-1 py-1 backdrop-blur dark:bg-neutral-950/90">
                    <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      {formatDay(day)}
                    </div>
                    <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
                    <div className="text-xs text-neutral-500">{events.length} event{events.length === 1 ? "" : "s"}</div>
                  </div>
                  <div className="space-y-2">
                    {events.map(ev => (
                      <EventCard key={ev.id} event={ev} selected={ev.id === selectedId} onClick={() => setSelectedId(ev.id)} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </main>

        {/* Right inspector */}
        <aside className="w-80 shrink-0 overflow-y-auto border-l border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          {selected ? <ReplayInspector event={selected} /> : <InspectorHint />}
        </aside>
      </div>
    </div>
  );
}

/* ────────── Presentational subcomponents ────────── */

function StatStrip({ stats }: { stats: ReturnType<typeof computeStats> }) {
  return (
    <div className="flex flex-wrap gap-3 text-xs">
      <Stat label="Events" value={stats.totalEvents} />
      <Stat label="Study min" value={stats.studyMinutes} />
      <Stat label="Quizzes" value={stats.quizzesCompleted} />
      <Stat label="Mastered" value={stats.conceptsMastered} />
      <Stat label="Streak" value={`${stats.streakDays}d`} accent />
    </div>
  );
}
function Stat({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className={`rounded-lg border px-3 py-1.5 ${accent
      ? "border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/40"
      : "border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"}`}>
      <div className="text-[10px] uppercase tracking-wide text-neutral-500">{label}</div>
      <div className="text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{value}</div>
    </div>
  );
}

function FilterGroup({
  icon: Icon, label, children,
}: { icon: typeof BookOpen; label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
        <Icon className="h-3 w-3" /> {label}
      </div>
      {children}
    </div>
  );
}

function EventCard({
  event, selected, onClick,
}: { event: TimelineEvent; selected: boolean; onClick: () => void }) {
  const Icon = ICONS[event.type] ?? Sparkles;
  return (
    <button type="button" onClick={onClick}
      className={`group flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${selected
        ? "border-blue-400 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30"
        : "border-neutral-200 bg-white hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-neutral-700"}`}>
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">{event.headline}</div>
          <div className="shrink-0 text-[11px] tabular-nums text-neutral-500">{formatTime(event.occurredAt)}</div>
        </div>
        <div className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">{event.summary}</div>
        <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] text-neutral-500">
          <Chip>{TIMELINE_TYPE_LABEL[event.type]}</Chip>
          {event.subject && <Chip>{event.subject}</Chip>}
          {event.chapter && <Chip>{event.chapter}</Chip>}
          {event.accuracy != null && <Chip>{Math.round(event.accuracy * 100)}% acc</Chip>}
          {event.durationSeconds != null && <Chip>{Math.round(event.durationSeconds / 60)}m</Chip>}
        </div>
      </div>
    </button>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 dark:bg-neutral-800">{children}</span>;
}

function ReplayInspector({ event }: { event: TimelineEvent }) {
  const Icon = ICONS[event.type] ?? Sparkles;
  return (
    <div className="space-y-4">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Replay inspector</div>
        <div className="mt-1 flex items-start gap-2">
          <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-md bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{event.headline}</div>
            <div className="text-xs text-neutral-500">{new Date(event.occurredAt).toLocaleString()}</div>
          </div>
        </div>
      </div>

      <p className="text-sm text-neutral-700 dark:text-neutral-300">{event.summary}</p>

      <dl className="space-y-1.5 text-xs">
        {event.subject && <Row label="Subject" value={event.subject} />}
        {event.chapter && <Row label="Chapter" value={event.chapter} />}
        {event.conceptName && <Row label="Concept" value={event.conceptName} />}
        {event.accuracy != null && <Row label="Accuracy" value={`${Math.round(event.accuracy * 100)}%`} />}
        {event.score != null && <Row label="Score" value={String(event.score)} />}
        {event.durationSeconds != null && <Row label="Duration" value={`${Math.round(event.durationSeconds / 60)} min`} />}
        {event.outcome && <Row label="Outcome" value={event.outcome} />}
        {event.source && <Row label="Source" value={event.source} />}
      </dl>

      <div className="space-y-1.5 pt-1">
        {event.conceptId && (
          <Link to="/concepts/$conceptId" params={{ conceptId: event.conceptId }}
            className="flex items-center justify-between rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-800 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
            Open concept page <BookOpen className="h-3.5 w-3.5" />
          </Link>
        )}
        <Link to="/knowledge-graph"
          className="flex items-center justify-between rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-800 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
          Show on knowledge graph <Network className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="rounded-md border border-dashed border-neutral-200 p-3 text-[11px] leading-snug text-neutral-500 dark:border-neutral-800">
        <div className="mb-1 flex items-center gap-1 font-medium text-neutral-700 dark:text-neutral-300">
          <Sparkles className="h-3 w-3" /> Raman memory
        </div>
        Ask Raman "continue where I left off here" and this event becomes the context for the next conversation.
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-neutral-100 pb-1 last:border-0 dark:border-neutral-800/60">
      <dt className="text-[10px] uppercase tracking-wide text-neutral-500">{label}</dt>
      <dd className="text-right text-neutral-800 dark:text-neutral-200">{value}</dd>
    </div>
  );
}

function InspectorHint() {
  return (
    <div className="space-y-3 text-sm">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Replay inspector</div>
      <p className="text-neutral-600 dark:text-neutral-400">
        Select any event on the left to see full context — the concept, the outcome, and quick jumps to the Concept Page, Workspace or Knowledge Graph.
      </p>
      <div className="rounded-md border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900/60 dark:text-neutral-400">
        <div className="mb-1 font-medium text-neutral-700 dark:text-neutral-200">Tip</div>
        Filter by "Mastered" to see everything you've locked in, or by "Weak topic" to plan a revision block.
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center dark:border-neutral-700 dark:bg-neutral-900">
      <Compass className="mx-auto mb-3 h-8 w-8 text-neutral-400" />
      <div className="text-base font-semibold text-neutral-800 dark:text-neutral-100">Your journey starts here</div>
      <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
        Study sessions, quizzes, flashcards and Raman chats will appear on your timeline automatically.
      </p>
    </div>
  );
}

/* ────────── Helpers ────────── */

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function formatDay(day: string) {
  const d = new Date(day + "T00:00:00");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - d.getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return d.toLocaleDateString([], { weekday: "long" });
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}
