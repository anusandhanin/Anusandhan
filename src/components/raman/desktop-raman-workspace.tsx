// Slice 5 — Desktop Raman Workspace (AI Operating System).
// Reuses shared WorkspaceCard primitives + existing Raman panels
// (context, suggested actions, agent tasks) to create a 12-col AI OS.
// Mobile layout is preserved by the caller — this only renders on lg+.

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Sparkles, MessageSquare, Mic, ArrowRight, Compass, Brain,
  UploadCloud, Network, Activity, FileText, BarChart3, Bookmark,
  CalendarRange, GraduationCap, BookOpen, Flame, Lightbulb, History,
  Target, Wand2, HelpCircle, Layers, Search, Newspaper,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { WorkspaceCard, KpiCard, ProgressRing, SmartEmpty } from "@/components/workspace/card";
import { RamanContextPanel } from "@/components/raman/context-panel";
import { AgentTasksPanel } from "@/components/raman/AgentTasksPanel";
import { cn } from "@/lib/utils";

/* ─────────────── Hero ─────────────── */

function RamanHeroCard() {
  const { user } = useAuth();
  const { exam, chapter, si } = useRamanContext();
  const first = (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ?? "there";
  const streak = si?.performance?.streak?.current ?? 0;
  const weak = si?.mastery?.weak?.[0]?.title;
  const rec = si?.recommendations?.[0];

  const prompts = [
    weak ? `Explain ${weak} in simple terms` : "What should I study next?",
    chapter?.label ? `Quiz me on ${chapter.label}` : "Give me a diagnostic quiz",
    exam ? `Summarize ${exam.short_name ?? exam.name} strategy` : "Help me pick an exam",
    "Plan my week",
  ];

  return (
    <section className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-violet-500/10 via-card to-indigo-500/10 dark:from-violet-950/40 dark:to-indigo-950/30 p-6">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-violet-400/20 blur-3xl" />
      <div className="relative flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md">
              <Sparkles className="size-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-violet-700 dark:text-violet-300">Raman · AI Operating System</div>
              <h1 className="font-heading text-2xl font-bold text-foreground">Hi {first}, ready when you are.</h1>
            </div>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {rec?.reason ?? rec?.title ?? (weak
              ? `I've noticed you've been slipping on ${weak}. Want to work on it together?`
              : "Ask anything about your exam, notes, or study plan — I remember your context.")}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {exam ? <Chip icon={GraduationCap} tone="violet">{exam.short_name ?? exam.name}</Chip> : null}
            {chapter?.label ? <Chip icon={BookOpen}>{chapter.label}</Chip> : null}
            {streak > 0 ? <Chip icon={Flame} tone="amber">{streak}-day streak</Chip> : null}
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Link
            to="/raman/tutor"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:brightness-110 transition"
          >
            <MessageSquare className="size-4" /> Ask anything <ArrowRight className="size-4" />
          </Link>
          <button
            type="button"
            title="Voice input (coming soon)"
            className="inline-flex items-center justify-center rounded-xl border border-border/70 bg-background/80 px-3 py-2.5 text-foreground/70 hover:text-foreground hover:border-border transition"
          >
            <Mic className="size-4" />
          </button>
        </div>
      </div>

      <div className="relative mt-5 flex flex-wrap gap-2">
        {prompts.map((p) => (
          <Link
            key={p}
            to="/raman/tutor"
            className="rounded-full border border-border/60 bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground/80 backdrop-blur hover:border-violet-400/60 hover:bg-violet-500/10 hover:text-violet-700 dark:hover:text-violet-300 transition"
          >
            {p}
          </Link>
        ))}
      </div>
    </section>
  );
}

function Chip({ icon: Icon, children, tone = "default" }: { icon: LucideIcon; children: React.ReactNode; tone?: "default" | "violet" | "amber" }) {
  const map = {
    default: "bg-muted text-foreground/80",
    violet: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
    amber: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  } as const;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", map[tone])}>
      <Icon className="size-3" /> {children}
    </span>
  );
}

/* ─────────────── Suggestion cards ─────────────── */

function SuggestionCard({ icon: Icon, title, desc, to }: { icon: LucideIcon; title: string; desc: string; to: string }) {
  return (
    <Link
      to={to}
      className="group flex items-start gap-3 rounded-xl border border-border/60 bg-card/60 p-3 hover:border-violet-400/60 hover:bg-violet-500/5 hover:-translate-y-0.5 transition"
    >
      <div className="grid size-8 place-items-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-300">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold text-foreground">{title}</div>
        <div className="text-[11px] text-muted-foreground line-clamp-2">{desc}</div>
      </div>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground group-hover:translate-x-0.5 group-hover:text-violet-600 transition" />
    </Link>
  );
}

function AISuggestions() {
  const { chapter, exam, si } = useRamanContext();
  const weak = si?.mastery?.weak?.[0]?.title ?? si?.mastery?.weak?.[0]?.subject;
  const slug = chapter?.slug;
  const suggestions = [
    slug ? { icon: BookOpen, title: `Continue ${chapter?.label}`, desc: "Pick up where you left off in the classroom.", to: `/classroom/${slug}` } : null,
    weak ? { icon: Lightbulb, title: `Revise ${weak}`, desc: "Your weakest topic right now — 15 min focused revision.", to: `/revision` } : null,
    { icon: FileText, title: "Generate Notes", desc: "Turn any chapter into concise notes.", to: slug ? `/ai/notes?chapter=${slug}` : "/notes" },
    { icon: Wand2, title: "Practice PYQs", desc: "Attempt previous-year questions tuned to your exam.", to: "/pyqs" },
    { icon: Target, title: "Take Mock", desc: "Full-length mock with instant analytics.", to: "/quizzes" },
    exam ? { icon: GraduationCap, title: `${exam.short_name ?? exam.name} strategy`, desc: "Refresh your exam strategy in 2 minutes.", to: `/exam-hub/${exam.id}` } : null,
  ].filter(Boolean) as Array<{ icon: LucideIcon; title: string; desc: string; to: string }>;
  return (
    <WorkspaceCard eyebrow="AI Suggestions" title="What Raman recommends" icon={Sparkles}>
      <div className="grid gap-2 sm:grid-cols-2">
        {suggestions.map((s) => <SuggestionCard key={s.title} {...s} />)}
      </div>
    </WorkspaceCard>
  );
}

/* ─────────────── Quick actions ─────────────── */

const QUICK_ACTIONS: Array<{ icon: LucideIcon; label: string; to: string }> = [
  { icon: FileText, label: "Generate Notes", to: "/ai/notes" },
  { icon: HelpCircle, label: "Generate Quiz", to: "/ai/quiz-generator" },
  { icon: Layers, label: "Flashcards", to: "/ai/smart-flashcards" },
  { icon: UploadCloud, label: "Summarize PDF", to: "/raman/uploads" },
  { icon: Brain, label: "Explain Concept", to: "/raman/tutor" },
  { icon: CalendarRange, label: "Plan Study", to: "/raman/planner" },
  { icon: Network, label: "Mind Map", to: "/ai/mind-map" },
  { icon: Target, label: "Generate Mock", to: "/quizzes" },
  { icon: Search, label: "Search Knowledge", to: "/library" },
  { icon: Newspaper, label: "Current Affairs", to: "/library" },
];

function QuickActionsCard() {
  return (
    <WorkspaceCard eyebrow="Quick Actions" title="Do more with Raman" icon={Wand2}>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-5">
        {QUICK_ACTIONS.map((a) => (
          <Link
            key={a.label}
            to={a.to}
            className="group flex flex-col items-center gap-1.5 rounded-lg border border-border/50 bg-card/50 p-2.5 text-center hover:border-violet-400/60 hover:bg-violet-500/5 transition"
          >
            <a.icon className="size-4 text-violet-600 dark:text-violet-300 group-hover:scale-110 transition" />
            <span className="text-[11px] font-semibold text-foreground/80">{a.label}</span>
          </Link>
        ))}
      </div>
    </WorkspaceCard>
  );
}

/* ─────────────── Learning Context ─────────────── */

function LearningContextCard() {
  const { si } = useRamanContext();
  const readiness = si?.performance?.exam_readiness ? Math.round(si.performance.exam_readiness) : 0;
  return (
    <WorkspaceCard eyebrow="Learning Context" title="What Raman knows" icon={Compass}>
      <div className="flex items-center gap-4">
        <ProgressRing value={readiness} sublabel="Readiness" />
        <div className="min-w-0 flex-1">
          <RamanContextPanel />
        </div>
      </div>
    </WorkspaceCard>
  );
}

/* ─────────────── Conversation history ─────────────── */

function useConversations() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["raman-sessions", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nova_sessions")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return data ?? [];
    },
  });
}

function ConversationHistoryCard() {
  const { data = [], isLoading } = useConversations();
  return (
    <WorkspaceCard
      eyebrow="Conversations"
      title="Recent chats"
      icon={History}
      action={<Link to="/raman/history" className="text-[11px] font-semibold text-violet-600 hover:underline">All</Link>}
    >
      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-muted/40" />)}</div>
      ) : data.length ? (
        <ul className="space-y-1.5">
          {data.slice(0, 6).map((c) => (
            <li key={c.id}>
              <Link
                to="/raman/tutor"
                search={{ session: c.id } as any}
                className="group flex items-center gap-2 rounded-lg border border-border/50 bg-card/50 px-2.5 py-2 hover:border-violet-400/60 hover:bg-violet-500/5 transition"
              >
                <MessageSquare className="size-3.5 text-violet-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-semibold text-foreground">{c.title || "Untitled chat"}</div>
                  <div className="text-[10px] text-muted-foreground">{new Date(c.updated_at).toLocaleString()}</div>
                </div>
                <ArrowRight className="size-3 text-muted-foreground group-hover:translate-x-0.5 transition" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <SmartEmpty title="No conversations yet" hint="Start your first chat with Raman." to="/raman/tutor" cta="Ask Raman" />
      )}
    </WorkspaceCard>
  );
}

/* ─────────────── Memory ─────────────── */

function MemoryCard() {
  const { user } = useAuth();
  const { data = [], isLoading } = useQuery({
    queryKey: ["raman-memory", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("raman_memory")
        .select("id, kind, content")
        .order("updated_at", { ascending: false })
        .limit(6);
      if (error) return [];
      return data ?? [];
    },
  });
  return (
    <WorkspaceCard
      eyebrow="Memory"
      title="Facts Raman remembers"
      icon={Brain}
      action={<Link to="/raman/memory" className="text-[11px] font-semibold text-violet-600 hover:underline">Manage</Link>}
    >
      {isLoading ? (
        <div className="h-16 animate-pulse rounded-lg bg-muted/40" />
      ) : data.length ? (
        <ul className="space-y-1.5">
          {data.slice(0, 5).map((m: any) => (
            <li key={m.id} className="flex items-start gap-2 rounded-lg border border-border/50 bg-card/40 px-2.5 py-1.5">
              <Bookmark className="mt-0.5 size-3 text-violet-500 shrink-0" />
              <div className="text-[11px] text-foreground/80 line-clamp-2">{m.content}</div>
            </li>
          ))}
        </ul>
      ) : (
        <SmartEmpty title="No memories yet" hint="Raman will remember your goals and preferences as you chat." to="/raman/memory" cta="Open memory" />
      )}
    </WorkspaceCard>
  );
}

/* ─────────────── Uploads ─────────────── */

function UploadsCard() {
  const { user } = useAuth();
  const { data = [], isLoading } = useQuery({
    queryKey: ["raman-uploads", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("nova_uploads")
        .select("id, filename, mime_type, created_at")
        .order("created_at", { ascending: false })
        .limit(6);
      if (error) return [];
      return data ?? [];
    },
  });
  return (
    <WorkspaceCard
      eyebrow="Uploads"
      title="Your documents"
      icon={UploadCloud}
      action={<Link to="/raman/uploads" className="text-[11px] font-semibold text-violet-600 hover:underline">All</Link>}
    >
      {isLoading ? (
        <div className="h-16 animate-pulse rounded-lg bg-muted/40" />
      ) : data.length ? (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {data.slice(0, 4).map((u: any) => (
            <li key={u.id} className="flex items-center gap-2 rounded-lg border border-border/50 bg-card/40 px-2.5 py-2">
              <FileText className="size-4 text-violet-500 shrink-0" />
              <div className="min-w-0">
                <div className="truncate text-[12px] font-semibold text-foreground">{u.filename}</div>
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{u.mime_type?.split("/")[1] ?? "file"}</div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <SmartEmpty title="No uploads yet" hint="Upload PDFs, notes, or images — Raman will read and summarize them." to="/raman/uploads" cta="Upload document" />
      )}
    </WorkspaceCard>
  );
}

/* ─────────────── Notes ─────────────── */

function NotesCard() {
  const { user } = useAuth();
  const { data = [], isLoading } = useQuery({
    queryKey: ["raman-notes", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("notes")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(5);
      if (error) return [];
      return data ?? [];
    },
  });
  return (
    <WorkspaceCard
      eyebrow="Notes"
      title="Recently generated"
      icon={FileText}
      action={<Link to="/notes" className="text-[11px] font-semibold text-violet-600 hover:underline">Open</Link>}
    >
      {isLoading ? (
        <div className="h-14 animate-pulse rounded-lg bg-muted/40" />
      ) : data.length ? (
        <ul className="space-y-1">
          {data.map((n: any) => (
            <li key={n.id} className="flex items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-muted/40 transition">
              <span className="truncate text-[12px] font-medium text-foreground">{n.title || "Untitled"}</span>
              <span className="text-[10px] text-muted-foreground">{new Date(n.updated_at).toLocaleDateString()}</span>
            </li>
          ))}
        </ul>
      ) : (
        <SmartEmpty title="No notes yet" hint="Ask Raman to turn a chapter into notes." to="/ai/notes" cta="Generate notes" />
      )}
    </WorkspaceCard>
  );
}

/* ─────────────── Study Plan ─────────────── */

function StudyPlanCard() {
  const { si } = useRamanContext();
  const dueToday = si?.revision?.due_today ?? [];
  const overdue = si?.revision?.overdue ?? [];
  return (
    <WorkspaceCard
      eyebrow="Study Plan"
      title="Today's plan"
      icon={CalendarRange}
      action={<Link to="/raman/planner" className="text-[11px] font-semibold text-violet-600 hover:underline">Planner</Link>}
    >
      {dueToday.length || overdue.length ? (
        <div className="space-y-2">
          {overdue.length ? (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-[12px] text-rose-700 dark:text-rose-300">
              <span className="font-bold">{overdue.length}</span> overdue revision{overdue.length > 1 ? "s" : ""} — clear these first.
            </div>
          ) : null}
          <ul className="space-y-1">
            {[...overdue, ...dueToday].slice(0, 5).map((t: any, i: number) => (
              <li key={i} className="flex items-center gap-2 rounded-lg border border-border/50 bg-card/40 px-2.5 py-1.5">
                <Target className="size-3.5 text-violet-500 shrink-0" />
                <span className="truncate text-[12px] font-medium">{t.title ?? t.subject ?? "Revision"}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <SmartEmpty title="You're all caught up" hint="Let Raman plan your next session." to="/raman/planner" cta="Plan today" />
      )}
    </WorkspaceCard>
  );
}

/* ─────────────── Knowledge Graph ─────────────── */

function KnowledgeGraphCard() {
  const { si } = useRamanContext();
  const weak = si?.mastery?.weak ?? [];
  const strong = si?.mastery?.strong ?? [];
  return (
    <WorkspaceCard eyebrow="Knowledge Graph" title="Your topic map" icon={Network}>
      {weak.length || strong.length ? (
        <div className="space-y-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-rose-600 dark:text-rose-300 mb-1">Weak links</div>
            <div className="flex flex-wrap gap-1">
              {weak.slice(0, 6).map((w: any, i: number) => (
                <span key={i} className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                  {w.title ?? w.subject}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-300 mb-1">Strong nodes</div>
            <div className="flex flex-wrap gap-1">
              {strong.slice(0, 6).map((s: any, i: number) => (
                <span key={i} className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  {s.title ?? s.subject}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <SmartEmpty title="Not enough data yet" hint="Attempt a few quizzes so Raman can map your knowledge." to="/quizzes" cta="Take a quiz" />
      )}
    </WorkspaceCard>
  );
}

/* ─────────────── Analytics ─────────────── */

function AnalyticsCard() {
  const { si } = useRamanContext();
  const perf = (si?.performance ?? {}) as Record<string, any>;
  const hours = Math.round((perf.study_hours_week ?? perf.study_hours ?? 0) as number);
  const accuracy = Math.round((perf.accuracy ?? perf.avg_accuracy ?? 0) as number);
  const streak = si?.performance?.streak?.current ?? 0;
  const topics = (si?.mastery?.weak?.length ?? 0) + (si?.mastery?.strong?.length ?? 0);
  return (
    <WorkspaceCard eyebrow="Learning Analytics" title="This week" icon={BarChart3}>
      <div className="grid grid-cols-2 gap-2">
        <KpiCard label="Study hours" value={hours} suffix="h" icon={Flame} tint="flame" />
        <KpiCard label="Accuracy" value={accuracy} suffix="%" icon={Target} tint="green" />
        <KpiCard label="Streak" value={streak} suffix="d" icon={Flame} tint="violet" />
        <KpiCard label="Topics covered" value={topics} icon={Layers} tint="sky" />
      </div>
    </WorkspaceCard>
  );
}

/* ─────────────── Agent activity ─────────────── */

function AgentActivityCard() {
  return (
    <WorkspaceCard eyebrow="Agent Activity" title="Background agents" icon={Activity} padded={false}>
      <div className="max-h-[420px] overflow-auto p-3">
        <AgentTasksPanel />
      </div>
    </WorkspaceCard>
  );
}

/* ─────────────── Main workspace ─────────────── */

export function DesktopRamanWorkspace() {
  return useMemo(
    () => (
      <div className="space-y-4">
        <RamanHeroCard />

        <div className="grid grid-cols-12 gap-4">
          {/* Left column: primary work surface */}
          <div className="col-span-12 xl:col-span-8 space-y-4">
            <AISuggestions />
            <StudyPlanCard />
            <QuickActionsCard />
            <div className="grid gap-4 lg:grid-cols-2">
              <UploadsCard />
              <NotesCard />
            </div>
            <KnowledgeGraphCard />
            <AnalyticsCard />
          </div>

          {/* Right column: contextual intelligence rail */}
          <div className="col-span-12 xl:col-span-4 space-y-4">
            <LearningContextCard />
            <MemoryCard />
            <ConversationHistoryCard />
            <AgentActivityCard />
          </div>
        </div>
      </div>
    ),
    [],
  );
}
