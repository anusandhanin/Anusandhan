import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { playSoundEvent } from "@/lib/sound/events";

import {
  CalendarRange, Plus, Sparkles, Check, Target, BookOpen, Brain, Layers,
  FileText, FileType2, FileImage, Upload, X, ArrowLeft, Loader2, Search,
  Pin, PinOff, Trash2, Copy, Pencil, Star, Archive, FolderPlus, Wand2,
  ChevronLeft, ChevronRight, Clock, Flame, TrendingUp, Trophy, Bell, Mail,
  CalendarDays, Calendar as CalIcon, CalendarClock, Printer, Download,
  FileDown, BarChart3, GripVertical, AlertCircle, Tag, CheckCircle2,
  Coffee, FlaskConical, Repeat, Zap, GraduationCap, ListChecks, Filter,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { SkeletonHero, SkeletonList } from "@/components/ui/skeletons/premium";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useStudioHandoff } from "@/components/ai/shared/use-studio-handoff";
import { PyqPlanPanel } from "@/components/study-planner/pyq-plan-panel";

export const Route = createFileRoute("/_authenticated/ai/study-planner")({
  head: () => ({ meta: [{ title: "Study Planner — Anusandhan" }] }),
  component: StudyPlannerStudio,
});

// ---------------- Types ----------------
type PlanMode = "daily" | "weekly" | "monthly" | "crash" | "revision" | "competitive";
type TimePref = "morning" | "afternoon" | "evening" | "night";
type Priority = "low" | "medium" | "high";
type SourceType = "topic" | "subject" | "notes" | "flashcards" | "quiz" | "pdf" | "image";
type ItemType = "study" | "revision" | "quiz" | "mock_test" | "flashcards" | "notes" | "break" | "rest";
type View = "dashboard" | "library" | "create" | "plan";

const MODES: { id: PlanMode; label: string; icon: string; desc: string }[] = [
  { id: "daily", label: "Daily Plan", icon: "📅", desc: "Today-by-today targets" },
  { id: "weekly", label: "Weekly Plan", icon: "📖", desc: "Week-long schedule" },
  { id: "monthly", label: "Monthly Plan", icon: "🗓", desc: "Long-form preparation" },
  { id: "crash", label: "Crash Course", icon: "⚡", desc: "Last-mile sprint" },
  { id: "revision", label: "Revision Only", icon: "🎯", desc: "Recap and recall" },
  { id: "competitive", label: "Competitive Exam", icon: "🏆", desc: "Mock-heavy regimen" },
];

const SOURCES: { id: SourceType; label: string; icon: any; desc: string }[] = [
  { id: "topic", label: "Manual Topic", icon: Sparkles, desc: "Type the topic" },
  { id: "subject", label: "Entire Subject", icon: BookOpen, desc: "Full syllabus" },
  { id: "notes", label: "Notes", icon: FileText, desc: "From your notes" },
  { id: "flashcards", label: "Flashcards", icon: Layers, desc: "From decks" },
  { id: "quiz", label: "Quiz Results", icon: Brain, desc: "Weak areas" },
  { id: "pdf", label: "PDF Upload", icon: FileType2, desc: "Syllabus PDF" },
  { id: "image", label: "Image Upload", icon: FileImage, desc: "Snap a page" },
];

const ITEM_META: Record<ItemType, { label: string; icon: any; color: string }> = {
  study: { label: "Study", icon: BookOpen, color: "bg-brand-soft text-brand" },
  revision: { label: "Revision", icon: Repeat, color: "bg-purple-500/15 text-purple-500" },
  quiz: { label: "Quiz", icon: Brain, color: "bg-warning/15 text-warning" },
  mock_test: { label: "Mock Test", icon: FlaskConical, color: "bg-destructive/15 text-destructive" },
  flashcards: { label: "Flashcards", icon: Layers, color: "bg-success/15 text-success" },
  notes: { label: "Notes", icon: FileText, color: "bg-blue-500/15 text-blue-500" },
  break: { label: "Break", icon: Coffee, color: "bg-muted text-muted-foreground" },
  rest: { label: "Rest Day", icon: Coffee, color: "bg-muted text-muted-foreground" },
};

const PRIORITY_META: Record<Priority, { label: string; color: string }> = {
  low: { label: "Low", color: "bg-muted text-muted-foreground" },
  medium: { label: "Medium", color: "bg-brand-soft text-brand" },
  high: { label: "High", color: "bg-destructive/15 text-destructive" },
};

// JSON encoded in goal field for plan-level metadata
type PlanMeta = {
  exam_name?: string; subject?: string; exam_date?: string; mode?: PlanMode;
  level?: "beginner" | "intermediate" | "advanced"; difficulty?: "easy" | "medium" | "hard";
  time_pref?: TimePref; days_per_week?: number; source?: SourceType;
  color?: string; tags?: string[]; folder?: string; pinned?: boolean;
  favorite?: boolean; archived?: boolean; bookmarked?: boolean;
};

function encodeMeta(m: PlanMeta, summary?: string) {
  return JSON.stringify({ summary: summary ?? "", ...m });
}
function decodeMeta(goal: string | null): PlanMeta & { summary?: string } {
  if (!goal) return {};
  try { return JSON.parse(goal); } catch { return { summary: goal }; }
}

// item description encodes: { notes, priority, tags, pinned, favorite }
type ItemMeta = { notes?: string; priority?: Priority; tags?: string[]; pinned?: boolean; favorite?: boolean };
function encodeItem(m: ItemMeta) { return JSON.stringify(m); }
function decodeItem(d: string | null): ItemMeta {
  if (!d) return {};
  try { return JSON.parse(d); } catch { return { notes: d }; }
}

// ---------------- Placeholder generator ----------------
function generateScheduleItems(opts: {
  start: Date; end: Date; mode: PlanMode; hoursPerDay: number; daysPerWeek: number;
  topic: string; subject?: string;
}): { scheduled_date: string; title: string; item_type: ItemType; duration_minutes: number; meta: ItemMeta }[] {
  const items: any[] = [];
  const cur = new Date(opts.start); cur.setHours(0, 0, 0, 0);
  const end = new Date(opts.end); end.setHours(0, 0, 0, 0);
  const days: Date[] = [];
  while (cur <= end) { days.push(new Date(cur)); cur.setDate(cur.getDate() + 1); }

  const sessionMins = Math.round((opts.hoursPerDay * 60) / 3);

  days.forEach((d, i) => {
    const isStudyDay = (i % 7) < opts.daysPerWeek;
    if (!isStudyDay) {
      items.push({
        scheduled_date: d.toISOString().slice(0, 10),
        title: "Rest day — recharge for tomorrow",
        item_type: "rest" as ItemType, duration_minutes: 0,
        meta: { priority: "low" as Priority, tags: ["rest"] },
      });
      return;
    }

    const dayNum = Math.floor(i / 1) + 1;
    const isRevisionDay = opts.mode === "revision" || (i > 0 && i % 7 === 6);
    const isMockDay = opts.mode === "competitive" && i % 5 === 4;
    const dateStr = d.toISOString().slice(0, 10);

    if (isMockDay) {
      items.push({
        scheduled_date: dateStr,
        title: `Mock test — ${opts.subject || opts.topic}`,
        item_type: "mock_test" as ItemType, duration_minutes: 90,
        meta: { priority: "high" as Priority, tags: ["mock", "exam"] },
      });
    }
    if (isRevisionDay) {
      items.push({
        scheduled_date: dateStr,
        title: `Revision: Week ${Math.ceil(dayNum / 7)} concepts`,
        item_type: "revision" as ItemType, duration_minutes: sessionMins,
        meta: { priority: "high" as Priority, tags: ["revision"] },
      });
      items.push({
        scheduled_date: dateStr,
        title: `Flashcard review — spaced repetition`,
        item_type: "flashcards" as ItemType, duration_minutes: 20,
        meta: { priority: "medium" as Priority, tags: ["srs"] },
      });
    } else {
      items.push({
        scheduled_date: dateStr,
        title: `Study: Chapter ${dayNum} of ${opts.topic}`,
        item_type: "study" as ItemType, duration_minutes: sessionMins,
        meta: { priority: "high" as Priority, tags: ["core"] },
      });
      items.push({
        scheduled_date: dateStr,
        title: `Read & summarise notes`,
        item_type: "notes" as ItemType, duration_minutes: Math.round(sessionMins / 2),
        meta: { priority: "medium" as Priority, tags: ["notes"] },
      });
      if (i % 2 === 1) {
        items.push({
          scheduled_date: dateStr,
          title: `Practice quiz — ${opts.topic}`,
          item_type: "quiz" as ItemType, duration_minutes: 25,
          meta: { priority: "medium" as Priority, tags: ["practice"] },
        });
      }
    }
    items.push({
      scheduled_date: dateStr,
      title: "Short break",
      item_type: "break" as ItemType, duration_minutes: 10,
      meta: { priority: "low" as Priority, tags: [] },
    });
  });

  return items;
}

// ---------------- Main ----------------
export function StudyPlannerStudio() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [view, setView] = useState<View>("dashboard");
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "archived">("active");

  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ["sp-plans", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_plans")
        .select("id,user_id,title,goal,start_date,end_date,minutes_per_day,status,ai_generated,created_at,updated_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: allItems = [] } = useQuery({
    queryKey: ["sp-all-items", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_plan_items")
        .select("id,plan_id,scheduled_date,title,description,item_type,duration_minutes,completed")
        .order("scheduled_date");
      if (error) throw error;
      return data ?? [];
    },
  });

  const enrichedPlans = useMemo(() => plans.map((p: any) => ({ ...p, meta: decodeMeta(p.goal) })), [plans]);

  const filteredPlans = useMemo(() => {
    let list = [...enrichedPlans];
    if (search) list = list.filter((p) => p.title?.toLowerCase().includes(search.toLowerCase()));
    if (filter === "active") list = list.filter((p) => !p.meta.archived);
    if (filter === "archived") list = list.filter((p) => p.meta.archived);
    list.sort((a, b) => {
      if (a.meta.pinned && !b.meta.pinned) return -1;
      if (!a.meta.pinned && b.meta.pinned) return 1;
      return +new Date(b.created_at) - +new Date(a.created_at);
    });
    return list;
  }, [enrichedPlans, search, filter]);

  // ---------- Stats ----------
  const stats = useMemo(() => {
    const total = allItems.length;
    const done = allItems.filter((i: any) => i.completed).length;
    const totalMinutes = allItems.reduce((s: number, i: any) => s + (i.completed ? i.duration_minutes : 0), 0);
    const today = new Date().toISOString().slice(0, 10);
    const todayItems = allItems.filter((i: any) => i.scheduled_date === today);
    const todayDone = todayItems.filter((i: any) => i.completed).length;
    const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
    const weekItems = allItems.filter((i: any) => new Date(i.scheduled_date) >= weekAgo);
    const weekDone = weekItems.filter((i: any) => i.completed).length;
    const completion = total ? Math.round((done / total) * 100) : 0;
    // streak
    const datesDone = Array.from(new Set(allItems.filter((i: any) => i.completed).map((i: any) => i.scheduled_date))).sort().reverse();
    let streak = 0;
    const d = new Date(); d.setHours(0, 0, 0, 0);
    for (const ds of datesDone) {
      if (ds === d.toISOString().slice(0, 10)) { streak++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return {
      total, done, totalHours: Math.round(totalMinutes / 60),
      todayItems: todayItems.length, todayDone,
      weekItems: weekItems.length, weekDone,
      completion, streak,
    };
  }, [allItems]);

  // ---------- Mutations ----------
  const updatePlan = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: any }) => {
      const { error } = await supabase.from("study_plans").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sp-plans"] }),
  });

  const togglePlanMeta = (plan: any, key: keyof PlanMeta) => {
    const meta = { ...plan.meta, [key]: !plan.meta[key] };
    updatePlan.mutate({ id: plan.id, patch: { goal: encodeMeta(meta, meta.summary) } });
  };

  const deletePlan = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("study_plans").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Plan deleted"); qc.invalidateQueries({ queryKey: ["sp-plans"] }); qc.invalidateQueries({ queryKey: ["sp-all-items"] }); },
  });

  const duplicatePlan = useMutation({
    mutationFn: async (id: string) => {
      if (!user) return;
      const src = plans.find((p: any) => p.id === id);
      if (!src) return;
      const { data: copy, error } = await supabase.from("study_plans").insert({
        user_id: user.id, title: `${src.title} (Copy)`, goal: src.goal,
        start_date: src.start_date, end_date: src.end_date,
        minutes_per_day: src.minutes_per_day, status: src.status, ai_generated: true,
      }).select().single();
      if (error) throw error;
      const items = allItems.filter((i: any) => i.plan_id === id);
      if (items.length) {
        await supabase.from("study_plan_items").insert(items.map((i: any) => ({
          plan_id: copy.id, user_id: user.id, scheduled_date: i.scheduled_date,
          title: i.title, description: i.description, item_type: i.item_type,
          duration_minutes: i.duration_minutes, completed: false,
        })));
      }
    },
    onSuccess: () => { toast.success("Plan duplicated"); qc.invalidateQueries({ queryKey: ["sp-plans"] }); qc.invalidateQueries({ queryKey: ["sp-all-items"] }); },
  });

  // Universal LearningContext handoff — jump to create panel when Raman recommends revision.
  const handoff = useStudioHandoff({
    source: "revision",
    onContext: () => { setView("create"); },
  });

  // ---------- Render switch ----------
  if (view === "create") {
    return <AppShell>{handoff.banner}<CreatePlanPanel onCancel={() => setView("dashboard")} onCreated={(id) => { setActivePlanId(id); setView("plan"); }} /></AppShell>;
  }

  if (view === "plan" && activePlanId) {
    return <AppShell><PlanDetail planId={activePlanId} onExit={() => setView("library")} /></AppShell>;
  }
  if (view === "library") {
    return (
      <AppShell>
        <LibraryHeader onBack={() => setView("dashboard")} onNew={() => setView("create")} />
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search plans…"
              className="w-full pl-10 pr-4 py-2.5 bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-ring text-sm" />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value as any)}
            className="px-3 py-2.5 bg-card border border-border rounded-xl text-sm">
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
        </div>

        {plansLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-48 rounded-3xl bg-muted animate-pulse" />)}</div>
        ) : filteredPlans.length === 0 ? (
          <EmptyState onCreate={() => setView("create")} />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPlans.map((plan: any) => {
              const items = allItems.filter((i: any) => i.plan_id === plan.id);
              return (
                <PlanCard
                  key={plan.id}
                  plan={plan} items={items}
                  onOpen={() => { setActivePlanId(plan.id); setView("plan"); }}
                  onPin={() => togglePlanMeta(plan, "pinned")}
                  onFav={() => togglePlanMeta(plan, "favorite")}
                  onArchive={() => togglePlanMeta(plan, "archived")}
                  onRename={(t: string) => updatePlan.mutate({ id: plan.id, patch: { title: t } })}
                  onDuplicate={() => duplicatePlan.mutate(plan.id)}
                  onDelete={() => { if (confirm(`Delete "${plan.title}"?`)) deletePlan.mutate(plan.id); }}
                />
              );
            })}
          </div>
        )}
      </AppShell>
    );
  }

  // -------- Dashboard --------
  const today = new Date().toISOString().slice(0, 10);
  const todaySchedule = allItems.filter((i: any) => i.scheduled_date === today);
  const upcoming = allItems.filter((i: any) => i.scheduled_date > today && !i.completed).slice(0, 6);
  const recentPlans = enrichedPlans.slice(0, 3);
  const nextExam = enrichedPlans
    .map((p: any) => p.meta.exam_date)
    .filter(Boolean)
    .sort()
    .find((d: string) => d >= today);

  return (
    <AppShell>
      <PageCanvas>
      {/* Header */}
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between mb-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="size-12 shrink-0 rounded-2xl bg-gradient-to-br from-brand to-purple-500 text-white grid place-items-center shadow-lg">
            <CalendarRange className="size-6" />
          </div>
          <div className="min-w-0">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold truncate">Study Planner</h1>
            <p className="text-muted-foreground text-xs sm:text-sm">Plan smarter. Study consistently. Hit every deadline with Raman.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setView("library")} className="px-3 py-2.5 rounded-xl border border-border bg-card hover:bg-muted text-sm font-medium inline-flex items-center gap-2"><ListChecks className="size-4" /> Library</button>
          <button onClick={() => setView("create")} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand text-brand-foreground hover:opacity-90 font-semibold text-sm shadow-soft"><Plus className="size-4" /> New Plan</button>
        </div>
      </header>

      {/* Stats */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatTile icon={Target} label="Today" value={`${stats.todayDone}/${stats.todayItems}`} tone="brand" />
        <StatTile icon={Clock} label="Hours studied" value={stats.totalHours} tone="purple" />
        <StatTile icon={Flame} label="Streak" value={`${stats.streak}d`} tone="warning" />
        <StatTile icon={TrendingUp} label="Completion" value={`${stats.completion}%`} tone="success" />
        <StatTile icon={CheckCircle2} label="Tasks done" value={stats.done} tone="brand" />
        <StatTile icon={CalendarDays} label="This week" value={`${stats.weekDone}/${stats.weekItems}`} tone="purple" />
        <StatTile icon={Trophy} label="XP earned" value={stats.done * 10} tone="warning" />
        <StatTile icon={GraduationCap} label="Next exam" value={nextExam ? daysUntil(nextExam) + "d" : "—"} tone="success" />
      </section>

      <section className="mb-6">
        <PyqPlanPanel />
      </section>

      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        {/* Today */}
        <section className="lg:col-span-2 bg-card border border-border rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-lg font-bold flex items-center gap-2"><CalendarClock className="size-5 text-brand" /> Today's schedule</h2>
            <span className="text-xs text-muted-foreground">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</span>
          </div>
          {todaySchedule.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Nothing planned for today. <button onClick={() => setView("create")} className="text-brand font-semibold hover:underline">Generate a plan →</button>
            </div>
          ) : (
            <ul className="space-y-2">
              {todaySchedule.map((it: any) => {
                const M = ITEM_META[it.item_type as ItemType] ?? ITEM_META.study;
                return (
                  <li key={it.id} className={`flex items-center gap-3 p-3 rounded-xl border border-border ${it.completed ? "opacity-60" : ""}`}>
                    <span className={`size-8 grid place-items-center rounded-lg ${M.color}`}><M.icon className="size-4" /></span>
                    <div className="flex-1 min-w-0">
                      <div className={`font-semibold text-sm truncate ${it.completed ? "line-through" : ""}`}>{it.title}</div>
                      <div className="text-[11px] text-muted-foreground">{M.label} · {it.duration_minutes}m</div>
                    </div>
                    {it.completed && <CheckCircle2 className="size-4 text-success shrink-0" />}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Exam countdown + Gamification */}
        <aside className="space-y-3">
          <div className="p-5 rounded-3xl border border-border bg-gradient-to-br from-brand to-purple-500 text-white">
            <div className="text-[10px] uppercase tracking-wider font-bold opacity-80 mb-1">Exam Countdown</div>
            <div className="font-heading text-3xl font-bold">{nextExam ? `${daysUntil(nextExam)} days` : "Set a date"}</div>
            <div className="text-xs opacity-80 mt-1">{nextExam ? `Next exam: ${new Date(nextExam).toDateString()}` : "Create a plan with an exam date"}</div>
          </div>
          <div className="p-5 rounded-3xl border border-border bg-card">
            <div className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground mb-3 flex items-center gap-2"><Trophy className="size-3.5" /> Gamification</div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <Mini label="XP" value={stats.done * 10} />
              <Mini label="Level" value={Math.max(1, Math.floor(stats.done / 10) + 1)} />
              <Mini label="Streak" value={`${stats.streak}d`} />
              <Mini label="Badges" value="—" />
            </div>
            <div className="mt-3 text-[10px] text-muted-foreground text-center">Daily & weekly challenges coming with Raman 2.0</div>
          </div>
        </aside>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <section className="bg-card border border-border rounded-3xl p-5">
          <h2 className="font-heading text-lg font-bold mb-3 flex items-center gap-2"><Bell className="size-4 text-brand" /> Reminders</h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: BookOpen, label: "Study", time: "8:00 PM" },
              { icon: Repeat, label: "Revision", time: "Daily" },
              { icon: Brain, label: "Quiz", time: "Wed, Fri" },
              { icon: Layers, label: "Flashcards", time: "Every 6h" },
              { icon: FlaskConical, label: "Mock test", time: "Sundays" },
              { icon: Sparkles, label: "Motivation", time: "Morning" },
              { icon: Mail, label: "Email digest", time: "Coming soon" },
              { icon: CalIcon, label: "Calendar sync", time: "Coming soon" },
            ].map((r) => (
              <div key={r.label} className="flex items-center gap-2 p-2.5 rounded-xl bg-muted/50">
                <r.icon className="size-4 text-brand shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{r.label}</div>
                  <div className="text-[10px] text-muted-foreground">{r.time}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-card border border-border rounded-3xl p-5">
          <h2 className="font-heading text-lg font-bold mb-3 flex items-center gap-2"><CalendarDays className="size-4 text-brand" /> Upcoming sessions</h2>
          {upcoming.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">No upcoming sessions.</div>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((it: any) => {
                const M = ITEM_META[it.item_type as ItemType] ?? ITEM_META.study;
                return (
                  <li key={it.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-muted/50">
                    <span className={`size-8 grid place-items-center rounded-lg ${M.color}`}><M.icon className="size-4" /></span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">{it.title}</div>
                      <div className="text-[11px] text-muted-foreground">{new Date(it.scheduled_date).toDateString()} · {it.duration_minutes}m</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Recent plans */}
      {recentPlans.length > 0 && (
        <section>
          <h2 className="font-heading text-lg font-bold mb-3">Recent plans</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentPlans.map((plan: any) => {
              const items = allItems.filter((i: any) => i.plan_id === plan.id);
              return (
                <PlanCard
                  key={plan.id} plan={plan} items={items}
                  onOpen={() => { setActivePlanId(plan.id); setView("plan"); }}
                  onPin={() => togglePlanMeta(plan, "pinned")} onFav={() => togglePlanMeta(plan, "favorite")}
                  onArchive={() => togglePlanMeta(plan, "archived")}
                  onRename={(t: string) => updatePlan.mutate({ id: plan.id, patch: { title: t } })}
                  onDuplicate={() => duplicatePlan.mutate(plan.id)}
                  onDelete={() => { if (confirm(`Delete "${plan.title}"?`)) deletePlan.mutate(plan.id); }}
                />
              );
            })}
          </div>
        </section>
      )}
          </PageCanvas>
    </AppShell>
  );
}

function daysUntil(date: string) {
  const d = new Date(date); d.setHours(0, 0, 0, 0);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((+d - +t) / 86400000));
}

// ---------------- Small pieces ----------------
function StatTile({ icon: Icon, label, value, tone }: any) {
  const tones: Record<string, string> = {
    brand: "from-brand/15 to-brand/5 text-brand",
    purple: "from-purple-500/15 to-purple-500/5 text-purple-500",
    success: "from-success/15 to-success/5 text-success",
    warning: "from-warning/15 to-warning/5 text-warning",
  };
  return (
    <div className={`p-4 rounded-2xl border border-border bg-gradient-to-br ${tones[tone]}`}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider font-bold opacity-80"><Icon className="size-3.5" /> {label}</div>
      <div className="font-heading text-2xl font-bold mt-1 text-foreground">{value}</div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: any }) {
  return (
    <div className="p-2 rounded-xl bg-muted/50">
      <div className="font-heading text-xl font-bold">{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
    </div>
  );
}

function LibraryHeader({ onBack, onNew }: { onBack: () => void; onNew: () => void }) {
  return (
    <header className="flex items-center justify-between gap-3 mb-6">
      <button onClick={onBack} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Dashboard</button>
      <h1 className="font-heading text-xl font-bold">All plans</h1>
      <button onClick={onNew} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-brand text-brand-foreground font-semibold text-sm"><Plus className="size-4" /> New</button>
    </header>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="bg-card border border-dashed border-border rounded-3xl p-12 text-center">
      <div className="size-16 mx-auto rounded-2xl bg-brand-soft text-brand grid place-items-center mb-4"><CalendarRange className="size-8" /></div>
      <h2 className="font-heading text-xl font-bold mb-2">Build your first study plan</h2>
      <p className="text-muted-foreground text-sm mb-6">Raman will draft a schedule from your topic, notes, or syllabus.</p>
      <button onClick={onCreate} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand text-brand-foreground font-semibold shadow-soft"><Wand2 className="size-4" /> Generate plan</button>
    </div>
  );
}

function PlanCard({ plan, items, onOpen, onPin, onFav, onArchive, onRename, onDuplicate, onDelete }: any) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(plan.title);
  const done = items.filter((i: any) => i.completed).length;
  const progress = items.length ? Math.round((done / items.length) * 100) : 0;
  const meta: PlanMeta = plan.meta || {};
  return (
    <article className="group p-5 bg-card border border-border rounded-3xl hover:border-brand/40 hover:shadow-soft transition flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          {meta.pinned && <Pin className="size-3.5 text-brand shrink-0" />}
          {meta.favorite && <Star className="size-3.5 text-warning fill-warning shrink-0" />}
          {meta.mode && <span className="text-[10px] uppercase tracking-wider font-bold text-brand bg-brand-soft px-2 py-0.5 rounded-full">{MODES.find((m) => m.id === meta.mode)?.icon} {meta.mode}</span>}
          {meta.archived && <span className="text-[10px] uppercase font-bold bg-muted text-muted-foreground px-2 py-0.5 rounded-full">Archived</span>}
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
          <button onClick={onPin} className="size-7 grid place-items-center rounded-lg hover:bg-muted" title="Pin">{meta.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}</button>
          <button onClick={onFav} className="size-7 grid place-items-center rounded-lg hover:bg-muted" title="Favorite"><Star className={`size-3.5 ${meta.favorite ? "fill-warning text-warning" : ""}`} /></button>
          <button onClick={() => setEditing(true)} className="size-7 grid place-items-center rounded-lg hover:bg-muted" title="Rename"><Pencil className="size-3.5" /></button>
          <button onClick={onDuplicate} className="size-7 grid place-items-center rounded-lg hover:bg-muted" title="Duplicate"><Copy className="size-3.5" /></button>
          <button onClick={onArchive} className="size-7 grid place-items-center rounded-lg hover:bg-muted" title="Archive"><Archive className="size-3.5" /></button>
          <button onClick={onDelete} className="size-7 grid place-items-center rounded-lg hover:bg-destructive/15 hover:text-destructive" title="Delete"><Trash2 className="size-3.5" /></button>
        </div>
      </div>
      {editing ? (
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)}
          onBlur={() => { setEditing(false); if (title !== plan.title) onRename(title); }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
          className="font-heading text-lg font-bold bg-transparent border-b border-brand outline-none mb-2" />
      ) : (
        <h3 className="font-heading text-lg font-bold mb-1 line-clamp-2">{plan.title}</h3>
      )}
      <div className="text-xs text-muted-foreground mb-3 space-y-0.5">
        {meta.exam_name && <div className="flex items-center gap-1"><GraduationCap className="size-3" /> {meta.exam_name}</div>}
        {meta.exam_date && <div className="flex items-center gap-1"><CalIcon className="size-3" /> Exam in {daysUntil(meta.exam_date)}d</div>}
        {meta.subject && <div className="flex items-center gap-1"><Tag className="size-3" /> {meta.subject}</div>}
      </div>
      <div className="mt-auto pt-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{done}/{items.length} tasks</span><span>{progress}%</span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-brand to-purple-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
        <button onClick={onOpen} className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-brand text-brand-foreground hover:opacity-90 font-semibold text-sm">
          Open plan <ChevronRight className="size-3.5" />
        </button>
      </div>
    </article>
  );
}

// ---------------- Create Plan ----------------
function CreatePlanPanel({ onCancel, onCreated }: { onCancel: () => void; onCreated: (id: string) => void }) {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [source, setSource] = useState<SourceType>("topic");
  const [mode, setMode] = useState<PlanMode>("weekly");
  const [form, setForm] = useState({
    title: "", exam_name: "", subject: "", topic: "", exam_date: "",
    hours: 2, days_per_week: 6, level: "intermediate" as const,
    difficulty: "medium" as const, time_pref: "evening" as TimePref,
    start_date: new Date().toISOString().slice(0, 10),
  });
  const [uploads, setUploads] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  // Pull sources
  const { data: notes = [] } = useQuery({
    queryKey: ["sp-src-notes", user?.id],
    enabled: !!user && source === "notes",
    queryFn: async () => (await supabase.from("ai_notes").select("id,title").order("created_at", { ascending: false }).limit(50)).data ?? [],
  });
  const { data: decks = [] } = useQuery({
    queryKey: ["sp-src-decks", user?.id],
    enabled: !!user && source === "flashcards",
    queryFn: async () => (await supabase.from("ai_flashcard_decks").select("id,title").order("created_at", { ascending: false }).limit(50)).data ?? [],
  });
  const { data: attempts = [] } = useQuery({
    queryKey: ["sp-src-attempts", user?.id],
    enabled: !!user && source === "quiz",
    queryFn: async () => (await supabase.from("quiz_attempts").select("id,quiz_id,correct_count,total_count,created_at").order("created_at", { ascending: false }).limit(25)).data ?? [],
  });

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setUploads((u) => [...u, ...Array.from(e.dataTransfer.files)]);
  }

  async function generate() {
    if (!user) return;
    setBusy(true);
    try {
      const title = form.title.trim() || form.exam_name || form.topic || form.subject || "Untitled plan";
      const start = new Date(form.start_date);
      let end: Date;
      if (form.exam_date) end = new Date(form.exam_date);
      else if (mode === "daily") { end = new Date(start); end.setDate(end.getDate() + 1); }
      else if (mode === "weekly") { end = new Date(start); end.setDate(end.getDate() + 7); }
      else if (mode === "crash") { end = new Date(start); end.setDate(end.getDate() + 5); }
      else { end = new Date(start); end.setDate(end.getDate() + 30); }

      const meta: PlanMeta = {
        exam_name: form.exam_name, subject: form.subject, exam_date: form.exam_date,
        mode, level: form.level, difficulty: form.difficulty,
        time_pref: form.time_pref, days_per_week: form.days_per_week, source,
      };
      const { data: plan, error } = await supabase.from("study_plans").insert({
        user_id: user.id, title,
        goal: encodeMeta(meta, `${form.topic || form.subject || form.exam_name} · ${mode} plan`),
        start_date: form.start_date,
        end_date: end.toISOString().slice(0, 10),
        minutes_per_day: form.hours * 60,
        status: "active", ai_generated: true,
      }).select().single();
      if (error) throw error;

      let items = generateScheduleItems({
        start, end, mode, hoursPerDay: form.hours, daysPerWeek: form.days_per_week,
        topic: form.topic || form.subject || form.exam_name || "your subject",
        subject: form.subject,
      });
      try {
        const totalDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86_400_000));
        const { generateStudyPlan } = await import("@/lib/ai.functions");
        const res: any = await generateStudyPlan({ data: {
          goal: `${title} — focus: ${form.topic || form.subject || form.exam_name || ""}; mode: ${mode}; level: ${form.level}; difficulty: ${form.difficulty}; time pref: ${form.time_pref}.`,
          days: Math.min(totalDays, 180),
          hoursPerDay: form.hours,
          topic: form.topic || form.subject || form.exam_name || undefined,
        } });
        const aiDays = Array.isArray(res?.days) ? res.days : [];
        if (aiDays.length) {
          const mapped: typeof items = [];
          for (const d of aiDays) {
            const dayIdx = Math.max(1, Number(d.day) || 1) - 1;
            const date = new Date(start); date.setDate(date.getDate() + dayIdx);
            const scheduled = date.toISOString().slice(0, 10);
            for (const t of d.tasks ?? []) {
              mapped.push({
                scheduled_date: scheduled,
                title: String(t.title ?? "Study task"),
                item_type: String(t.type ?? "read"),
                duration_minutes: Math.max(5, Math.min(360, Number(t.minutes) || 30)),
                meta: { subject: t.subject ?? form.subject ?? null, source: "ai" },
              } as any);
            }
          }
          if (mapped.length) items = mapped;
        }
      } catch (err: any) {
        toast.error(err?.message || "AI scheduling failed, using fallback");
      }
      if (items.length) {
        await supabase.from("study_plan_items").insert(items.map((it) => ({
          plan_id: plan.id, user_id: user.id,
          scheduled_date: it.scheduled_date, title: it.title,
          description: encodeItem(it.meta), item_type: it.item_type,
          duration_minutes: it.duration_minutes, completed: false,
        })));
      }

      toast.success("Plan generated ✨");
      onCreated(plan.id);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to generate plan");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <button onClick={onCancel} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"><ArrowLeft className="size-4" /> Back</button>
      <div className="bg-card border border-border rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="size-11 rounded-2xl bg-gradient-to-br from-brand to-purple-500 text-white grid place-items-center"><Wand2 className="size-5" /></div>
          <div>
            <h2 className="font-heading text-2xl font-bold">Generate study plan</h2>
            <p className="text-xs text-muted-foreground">Raman drafts the schedule from your inputs. AI is in preview — using high-quality placeholders.</p>
          </div>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-2 mb-6 text-xs">
          {["Source", "Mode", "Details"].map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <span className={`size-6 grid place-items-center rounded-full font-bold ${step > i ? "bg-success text-success-foreground" : step === i + 1 ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground"}`}>{step > i ? "✓" : i + 1}</span>
              <span className={step === i + 1 ? "font-bold" : "text-muted-foreground"}>{s}</span>
              {i < 2 && <ChevronRight className="size-3 text-muted-foreground" />}
            </div>
          ))}
        </div>

        {step === 1 && (
          <>
            <div className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground mb-2">Plan source</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              {SOURCES.map((s) => (
                <button key={s.id} onClick={() => setSource(s.id)}
                  className={`p-3 rounded-2xl border text-left transition ${source === s.id ? "border-brand bg-brand-soft" : "border-border hover:border-brand/40"}`}>
                  <s.icon className={`size-4 mb-1.5 ${source === s.id ? "text-brand" : "text-muted-foreground"}`} />
                  <div className="text-xs font-bold">{s.label}</div>
                  <div className="text-[10px] text-muted-foreground line-clamp-1">{s.desc}</div>
                </button>
              ))}
            </div>

            {source === "topic" && (
              <input value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="e.g. Thermodynamics, Indian Constitution…"
                className="w-full px-4 py-3 bg-background border border-border rounded-xl mb-2" />
            )}
            {source === "subject" && (
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Class 12 Physics"
                className="w-full px-4 py-3 bg-background border border-border rounded-xl mb-2" />
            )}
            {source === "notes" && (
              <div className="max-h-44 overflow-y-auto border border-border rounded-xl divide-y">
                {notes.length === 0 ? <div className="p-4 text-sm text-muted-foreground">No saved notes yet.</div> :
                  notes.map((n: any) => (
                    <button key={n.id} onClick={() => setForm({ ...form, topic: n.title })} className={`w-full text-left p-3 text-sm hover:bg-muted ${form.topic === n.title ? "bg-brand-soft" : ""}`}>{n.title}</button>
                  ))}
              </div>
            )}
            {source === "flashcards" && (
              <div className="max-h-44 overflow-y-auto border border-border rounded-xl divide-y">
                {decks.length === 0 ? <div className="p-4 text-sm text-muted-foreground">No decks yet.</div> :
                  decks.map((d: any) => (
                    <button key={d.id} onClick={() => setForm({ ...form, topic: d.title })} className={`w-full text-left p-3 text-sm hover:bg-muted ${form.topic === d.title ? "bg-brand-soft" : ""}`}>{d.title}</button>
                  ))}
              </div>
            )}
            {source === "quiz" && (
              <div className="max-h-44 overflow-y-auto border border-border rounded-xl divide-y">
                {attempts.length === 0 ? <div className="p-4 text-sm text-muted-foreground">No attempts yet.</div> :
                  attempts.map((a: any) => (
                    <button key={a.id} onClick={() => setForm({ ...form, topic: `Quiz review ${a.correct_count}/${a.total_count}` })} className="w-full text-left p-3 text-sm hover:bg-muted">
                      Attempt · {a.correct_count}/{a.total_count} <span className="text-xs text-muted-foreground"> · {new Date(a.created_at).toLocaleDateString()}</span>
                    </button>
                  ))}
              </div>
            )}
            {(source === "pdf" || source === "image") && (
              <div onDrop={onDrop} onDragOver={(e) => e.preventDefault()}
                className="p-6 border-2 border-dashed border-border rounded-2xl text-center hover:border-brand transition">
                <Upload className="size-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm font-semibold">Drop your {source === "pdf" ? "PDF syllabus" : "images"} here</p>
                <label className="inline-block mt-2 text-xs text-brand hover:underline cursor-pointer">
                  or browse
                  <input type="file" multiple accept={source === "pdf" ? ".pdf" : ".jpg,.jpeg,.png,.webp"} className="hidden"
                    onChange={(e) => setUploads((u) => [...u, ...Array.from(e.target.files ?? [])])} />
                </label>
                {uploads.length > 0 && (
                  <ul className="mt-3 text-left text-sm space-y-1">
                    {uploads.map((f, i) => (
                      <li key={i} className="flex items-center gap-2"><FileText className="size-4 text-muted-foreground" /><span className="flex-1 truncate">{f.name}</span><button onClick={() => setUploads((u) => u.filter((_, j) => j !== i))}><X className="size-3.5" /></button></li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <div className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground mb-2">Planning mode</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {MODES.map((m) => (
                <button key={m.id} onClick={() => setMode(m.id)}
                  className={`p-4 rounded-2xl border text-left transition ${mode === m.id ? "border-brand bg-brand-soft" : "border-border hover:border-brand/40"}`}>
                  <div className="text-2xl mb-1">{m.icon}</div>
                  <div className="text-sm font-bold">{m.label}</div>
                  <div className="text-[11px] text-muted-foreground">{m.desc}</div>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Plan title"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. JEE Sprint" className="input" /></Field>
            <Field label="Exam name"><input value={form.exam_name} onChange={(e) => setForm({ ...form, exam_name: e.target.value })} placeholder="e.g. NEET, CBSE, GATE" className="input" /></Field>
            <Field label="Subject"><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Physics" className="input" /></Field>
            <Field label="Exam date"><input type="date" value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} className="input" /></Field>
            <Field label="Start date"><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input" /></Field>
            <Field label="Hours / day"><input type="number" min={1} max={12} value={form.hours} onChange={(e) => setForm({ ...form, hours: +e.target.value || 2 })} className="input" /></Field>
            <Field label="Days / week"><input type="number" min={1} max={7} value={form.days_per_week} onChange={(e) => setForm({ ...form, days_per_week: +e.target.value || 6 })} className="input" /></Field>
            <Field label="Preparation level">
              <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as any })} className="input">
                <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
              </select>
            </Field>
            <Field label="Difficulty">
              <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as any })} className="input">
                <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
              </select>
            </Field>
            <Field label="Preferred time">
              <select value={form.time_pref} onChange={(e) => setForm({ ...form, time_pref: e.target.value as TimePref })} className="input">
                <option value="morning">🌅 Morning</option><option value="afternoon">☀️ Afternoon</option>
                <option value="evening">🌆 Evening</option><option value="night">🌙 Night</option>
              </select>
            </Field>
          </div>
        )}

        {/* nav */}
        <div className="flex justify-between gap-2 mt-6">
          <button onClick={() => (step > 1 ? setStep(step - 1) : onCancel())} className="px-4 py-2.5 rounded-xl border border-border hover:bg-muted text-sm font-medium">{step > 1 ? "Back" : "Cancel"}</button>
          {step < 3 ? (
            <button onClick={() => setStep(step + 1)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand text-brand-foreground font-semibold text-sm">Next <ChevronRight className="size-4" /></button>
          ) : (
            <button onClick={generate} disabled={busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand text-brand-foreground font-semibold text-sm shadow-soft disabled:opacity-60">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} Generate plan
            </button>
          )}
        </div>
      </div>

      <style>{`.input{width:100%;padding:.625rem .75rem;background:hsl(var(--background));border:1px solid hsl(var(--border));border-radius:.75rem;font-size:.875rem;outline:none}.input:focus{box-shadow:0 0 0 2px hsl(var(--ring))}`}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

// ---------------- Plan Detail (calendar + tasks + analytics) ----------------
function PlanDetail({ planId, onExit }: { planId: string; onExit: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [calView, setCalView] = useState<"month" | "week" | "day">("month");
  const [cursor, setCursor] = useState<Date>(new Date());
  const [tab, setTab] = useState<"calendar" | "tasks" | "analytics">("calendar");
  const [taskSearch, setTaskSearch] = useState("");
  const [taskFilter, setTaskFilter] = useState<ItemType | "all">("all");
  const [taskSort, setTaskSort] = useState<"date" | "priority" | "alpha">("date");

  const { data: plan } = useQuery({
    queryKey: ["sp-plan", planId],
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    queryFn: async () =>
      (
        await supabase
          .from("study_plans")
          .select("id,user_id,title,goal,start_date,end_date,minutes_per_day,status,ai_generated,created_at,updated_at")
          .eq("id", planId)
          .single()
      ).data,
  });
  const { data: items = [] } = useQuery({
    queryKey: ["sp-items", planId],
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    queryFn: async () =>
      (
        await supabase
          .from("study_plan_items")
          .select("id,plan_id,scheduled_date,title,description,item_type,duration_minutes,completed")
          .eq("plan_id", planId)
          .order("scheduled_date")
      ).data ?? [],
  });

  const enrichedItems = useMemo(() => items.map((i: any) => ({ ...i, meta: decodeItem(i.description) })), [items]);
  const meta: PlanMeta = plan ? decodeMeta(plan.goal) : {};

  const toggleDone = useMutation({
    mutationFn: async (it: any) => {
      const { error } = await supabase.from("study_plan_items").update({ completed: !it.completed }).eq("id", it.id);
      if (error) throw error;
      if (!it.completed) {
        const { recordLearningEvent, syncMissionProgress } = await import("@/lib/learning-engine");
        await recordLearningEvent({
          event_type: "planner_task_completed",
          source: "study-planner",
          topic: it.title ?? null,
          metadata: { plan_id: planId, item_id: it.id },
        });
        await syncMissionProgress();
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sp-items", planId] }),
  });
  const updateItem = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: any }) => {
      const { error } = await supabase.from("study_plan_items").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sp-items", planId] }),
  });
  const deleteItem = useMutation({
    mutationFn: async (id: string) => { await supabase.from("study_plan_items").delete().eq("id", id); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sp-items", planId] }),
  });
  const addItem = useMutation({
    mutationFn: async (it: any) => {
      if (!user) return;
      await supabase.from("study_plan_items").insert({ ...it, plan_id: planId, user_id: user.id });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sp-items", planId] }),
  });

  const completion = items.length ? Math.round((items.filter((i: any) => i.completed).length / items.length) * 100) : 0;
  const totalMinutes = items.reduce((s: number, i: any) => s + i.duration_minutes, 0);
  const doneMinutes = items.filter((i: any) => i.completed).reduce((s: number, i: any) => s + i.duration_minutes, 0);

  // Sound scaffolding — celebrate when the plan reaches 100% complete.
  const celebratedRef = useRef(false);
  useEffect(() => {
    if (completion === 100 && items.length > 0 && !celebratedRef.current) {
      celebratedRef.current = true;
      playSoundEvent("planner_finished");
      playSoundEvent("achievement_unlocked");
    }
    if (completion < 100) celebratedRef.current = false;
  }, [completion, items.length]);

  async function exportPDF() {
    if (!plan) return;
    const { buildStudyPlannerPDF } = await import("@/lib/pdf");
    const pdf = buildStudyPlannerPDF({
      title: plan.title,
      startDate: plan.start_date ?? "",
      endDate: plan.end_date ?? "",
      mode: meta.mode ?? undefined,
      items: enrichedItems.map((it: any) => ({
        scheduled_date: it.scheduled_date,
        title: it.title,
        item_type: ITEM_META[it.item_type as ItemType]?.label ?? it.item_type,
        duration_minutes: it.duration_minutes,
        completed: it.completed,
      })),
    });
    pdf.save(plan.title);
  }
  function exportCSV() {
    const rows = [["date", "type", "title", "duration_min", "completed"], ...enrichedItems.map((i: any) => [i.scheduled_date, i.item_type, i.title, i.duration_minutes, i.completed])];
    const csv = rows.map((r) => r.map((s) => `"${String(s).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `${plan?.title ?? "plan"}.csv`; a.click();
  }
  function exportMD() {
    const md = `# ${plan?.title}\n\n` + enrichedItems.map((i: any) => `- ${i.completed ? "[x]" : "[ ]"} **${i.scheduled_date}** · ${ITEM_META[i.item_type as ItemType]?.label}: ${i.title} _(${i.duration_minutes}m)_`).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = `${plan?.title ?? "plan"}.md`; a.click();
  }
  function exportICS() {
    const ev = enrichedItems.map((i: any) => {
      const dt = i.scheduled_date.replace(/-/g, "");
      return `BEGIN:VEVENT\nUID:${i.id}@anusandhan\nDTSTART;VALUE=DATE:${dt}\nSUMMARY:${i.title}\nEND:VEVENT`;
    }).join("\n");
    const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Anusandhan//EN\n${ev}\nEND:VCALENDAR`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = `${plan?.title ?? "plan"}.ics`; a.click();
  }

  if (!plan) {
    return (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <SkeletonHero />
        <SkeletonList rows={5} />
      </div>
    );
  }

  return (
    <div>
      <button onClick={onExit} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-3"><ArrowLeft className="size-4" /> Library</button>

      <div className="bg-card border border-border rounded-3xl p-5 mb-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:flex sm:flex-wrap sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              {meta.mode && <span className="text-[10px] uppercase tracking-wider font-bold text-brand bg-brand-soft px-2 py-0.5 rounded-full">{MODES.find((m) => m.id === meta.mode)?.icon} {meta.mode}</span>}
              {meta.subject && <span className="text-[10px] uppercase font-bold bg-muted text-muted-foreground px-2 py-0.5 rounded-full">{meta.subject}</span>}
            </div>
            <h1 className="font-heading text-2xl font-bold truncate">{plan.title}</h1>
            <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-3">
              <span><CalIcon className="inline size-3 mr-1" />{plan.start_date} → {plan.end_date}</span>
              {meta.exam_date && <span><GraduationCap className="inline size-3 mr-1" />Exam in {daysUntil(meta.exam_date)}d</span>}
              <span><Clock className="inline size-3 mr-1" />{Math.round(totalMinutes / 60)}h total</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            <button onClick={exportPDF} title="PDF" className="size-9 grid place-items-center rounded-lg border border-border hover:bg-muted"><FileDown className="size-4" /></button>
            <button onClick={() => window.print()} title="Print" className="size-9 grid place-items-center rounded-lg border border-border hover:bg-muted"><Printer className="size-4" /></button>
            <button onClick={exportCSV} title="CSV" className="size-9 grid place-items-center rounded-lg border border-border hover:bg-muted"><Download className="size-4" /></button>
            <button onClick={exportMD} title="Markdown" className="size-9 grid place-items-center rounded-lg border border-border hover:bg-muted"><FileText className="size-4" /></button>
            <button onClick={exportICS} title="Calendar" className="size-9 grid place-items-center rounded-lg border border-border hover:bg-muted"><CalIcon className="size-4" /></button>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5"><span>Progress</span><span>{completion}% · {Math.round(doneMinutes / 60)}h done</span></div>
          <div className="h-2 bg-muted rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-brand to-purple-500 transition-all" style={{ width: `${completion}%` }} /></div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 p-1 bg-muted/50 rounded-xl w-fit">
        {[
          { id: "calendar", label: "Calendar", icon: CalIcon },
          { id: "tasks", label: "Tasks", icon: ListChecks },
          { id: "analytics", label: "Analytics", icon: BarChart3 },
        ].map((t: any) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 ${tab === t.id ? "bg-card shadow-soft text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            <t.icon className="size-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "calendar" && (
        <CalendarView view={calView} setView={setCalView} cursor={cursor} setCursor={setCursor} items={enrichedItems} onToggle={(it: any) => toggleDone.mutate(it)} />
      )}
      {tab === "tasks" && (
        <TasksView items={enrichedItems} planId={planId} search={taskSearch} setSearch={setTaskSearch} filter={taskFilter} setFilter={setTaskFilter} sort={taskSort} setSort={setTaskSort}
          onToggle={(it: any) => toggleDone.mutate(it)} onDelete={(id: string) => deleteItem.mutate(id)}
          onUpdate={(id: string, patch: any) => updateItem.mutate({ id, patch })}
          onAdd={(it: any) => addItem.mutate(it)}
          onDuplicate={(it: any) => addItem.mutate({ scheduled_date: it.scheduled_date, title: `${it.title} (copy)`, description: it.description, item_type: it.item_type, duration_minutes: it.duration_minutes, completed: false })} />
      )}
      {tab === "analytics" && <AnalyticsView items={enrichedItems} meta={meta} />}
    </div>
  );
}

// ---------------- Calendar ----------------
function CalendarView({ view, setView, cursor, setCursor, items, onToggle }: any) {
  return (
    <div className="bg-card border border-border rounded-3xl p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
        <div className="flex items-center gap-1">
          <button onClick={() => {
            const d = new Date(cursor);
            if (view === "month") d.setMonth(d.getMonth() - 1);
            else if (view === "week") d.setDate(d.getDate() - 7);
            else d.setDate(d.getDate() - 1);
            setCursor(d);
          }} className="size-9 grid place-items-center rounded-lg border border-border hover:bg-muted"><ChevronLeft className="size-4" /></button>
          <button onClick={() => setCursor(new Date())} className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-border hover:bg-muted">Today</button>
          <button onClick={() => {
            const d = new Date(cursor);
            if (view === "month") d.setMonth(d.getMonth() + 1);
            else if (view === "week") d.setDate(d.getDate() + 7);
            else d.setDate(d.getDate() + 1);
            setCursor(d);
          }} className="size-9 grid place-items-center rounded-lg border border-border hover:bg-muted"><ChevronRight className="size-4" /></button>
          <h3 className="font-heading text-lg font-bold ml-2">{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric", ...(view === "day" ? { day: "numeric" } : {}) })}</h3>
        </div>
        <div className="flex gap-1 p-1 bg-muted/50 rounded-lg">
          {["month", "week", "day"].map((v) => (
            <button key={v} onClick={() => setView(v)} className={`px-3 py-1 rounded text-xs font-semibold capitalize ${view === v ? "bg-card shadow-soft" : "text-muted-foreground"}`}>{v}</button>
          ))}
        </div>
      </div>

      {view === "month" && <MonthGrid cursor={cursor} items={items} onToggle={onToggle} />}
      {view === "week" && <WeekView cursor={cursor} items={items} onToggle={onToggle} />}
      {view === "day" && <DayView cursor={cursor} items={items} onToggle={onToggle} />}
    </div>
  );
}

function MonthGrid({ cursor, items, onToggle }: any) {
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const start = new Date(first); start.setDate(start.getDate() - first.getDay());
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); cells.push(d); }
  const today = new Date().toISOString().slice(0, 10);
  const [selected, setSelected] = useState<string | null>(today);
  const selectedItems = items.filter((i: any) => i.scheduled_date === selected);
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-[10px] uppercase font-bold text-muted-foreground mb-1">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="text-center py-1">{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d) => {
          const ds = d.toISOString().slice(0, 10);
          const dayItems = items.filter((i: any) => i.scheduled_date === ds);
          const isCurrentMonth = d.getMonth() === month;
          const isToday = ds === today;
          const isSelected = ds === selected;
          return (
            <button key={ds} onClick={() => setSelected(ds)}
              className={`aspect-square sm:aspect-auto sm:min-h-[78px] p-1.5 rounded-lg border text-left text-xs transition ${isSelected ? "border-brand bg-brand-soft" : "border-transparent hover:border-border hover:bg-muted/30"} ${!isCurrentMonth ? "opacity-40" : ""}`}>
              <div className={`text-[11px] font-bold ${isToday ? "size-5 rounded-full bg-brand text-brand-foreground grid place-items-center" : ""}`}>{d.getDate()}</div>
              <div className="hidden sm:flex flex-wrap gap-0.5 mt-1">
                {dayItems.slice(0, 3).map((i: any) => {
                  const M = ITEM_META[i.item_type as ItemType] ?? ITEM_META.study;
                  return <span key={i.id} className={`size-1.5 rounded-full ${M.color.split(" ")[0]}`}></span>;
                })}
                {dayItems.length > 3 && <span className="text-[9px] text-muted-foreground">+{dayItems.length - 3}</span>}
              </div>
              <div className="sm:hidden">{dayItems.length > 0 && <span className="text-[9px] text-brand font-bold">●{dayItems.length}</span>}</div>
            </button>
          );
        })}
      </div>
      {selected && (
        <div className="mt-4 pt-4 border-t border-border">
          <div className="text-xs font-bold text-muted-foreground mb-2">{new Date(selected).toDateString()}</div>
          {selectedItems.length === 0 ? <div className="text-sm text-muted-foreground py-4 text-center">No tasks on this day</div> :
            <ul className="space-y-1.5">{selectedItems.map((it: any) => <TaskRow key={it.id} it={it} onToggle={() => onToggle(it)} />)}</ul>}
        </div>
      )}
    </div>
  );
}

function WeekView({ cursor, items, onToggle }: any) {
  const start = new Date(cursor); start.setDate(start.getDate() - start.getDay());
  const days: Date[] = []; for (let i = 0; i < 7; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
  return (
    <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
      {days.map((d) => {
        const ds = d.toISOString().slice(0, 10);
        const dayItems = items.filter((i: any) => i.scheduled_date === ds);
        const isToday = ds === new Date().toISOString().slice(0, 10);
        return (
          <div key={ds} className={`p-2 rounded-xl border ${isToday ? "border-brand bg-brand-soft" : "border-border"}`}>
            <div className="text-[10px] uppercase font-bold text-muted-foreground">{d.toLocaleDateString(undefined, { weekday: "short" })}</div>
            <div className="font-heading text-lg font-bold mb-2">{d.getDate()}</div>
            <ul className="space-y-1">
              {dayItems.length === 0 && <li className="text-[11px] text-muted-foreground italic">—</li>}
              {dayItems.map((it: any) => <TaskRow key={it.id} it={it} onToggle={() => onToggle(it)} compact />)}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function DayView({ cursor, items, onToggle }: any) {
  const ds = cursor.toISOString().slice(0, 10);
  const dayItems = items.filter((i: any) => i.scheduled_date === ds);
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-2">{cursor.toDateString()}</div>
      {dayItems.length === 0 ? <div className="py-12 text-center text-sm text-muted-foreground">Free day — nothing scheduled.</div> :
        <ul className="space-y-2">{dayItems.map((it: any) => <TaskRow key={it.id} it={it} onToggle={() => onToggle(it)} />)}</ul>}
    </div>
  );
}

function TaskRow({ it, onToggle, compact }: any) {
  const M = ITEM_META[it.item_type as ItemType] ?? ITEM_META.study;
  return (
    <li className={`flex items-center gap-2 p-1.5 rounded-lg ${compact ? "text-[11px]" : "text-sm"} ${it.completed ? "opacity-60" : ""}`}>
      <button onClick={onToggle} className={`size-4 shrink-0 rounded border ${it.completed ? "bg-success border-success" : "border-border hover:border-brand"}`}>
        {it.completed && <Check className="size-3 text-success-foreground mx-auto" />}
      </button>
      <span className={`size-5 grid place-items-center rounded ${M.color}`}><M.icon className="size-3" /></span>
      <span className={`flex-1 min-w-0 truncate font-medium ${it.completed ? "line-through" : ""}`}>{it.title}</span>
      {!compact && <span className="text-[10px] text-muted-foreground">{it.duration_minutes}m</span>}
    </li>
  );
}

// ---------------- Tasks ----------------
function TasksView({ items, planId, search, setSearch, filter, setFilter, sort, setSort, onToggle, onDelete, onUpdate, onAdd, onDuplicate }: any) {
  const [adding, setAdding] = useState(false);
  const [newItem, setNewItem] = useState<any>({ title: "", item_type: "study", duration_minutes: 30, scheduled_date: new Date().toISOString().slice(0, 10) });
  const [editingId, setEditingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list = items.filter((i: any) => (filter === "all" || i.item_type === filter) && (!search || i.title.toLowerCase().includes(search.toLowerCase())));
    list.sort((a: any, b: any) => {
      if (a.meta?.pinned && !b.meta?.pinned) return -1;
      if (!a.meta?.pinned && b.meta?.pinned) return 1;
      if (sort === "alpha") return a.title.localeCompare(b.title);
      if (sort === "priority") return (b.meta?.priority === "high" ? 1 : 0) - (a.meta?.priority === "high" ? 1 : 0);
      return a.scheduled_date.localeCompare(b.scheduled_date);
    });
    return list;
  }, [items, search, filter, sort]);

  return (
    <div className="bg-card border border-border rounded-3xl p-4 sm:p-6">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks…"
            className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-xl text-sm" />
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="px-3 py-2 bg-background border border-border rounded-xl text-sm">
          <option value="all">All types</option>
          {Object.entries(ITEM_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className="px-3 py-2 bg-background border border-border rounded-xl text-sm">
          <option value="date">By date</option><option value="priority">By priority</option><option value="alpha">A → Z</option>
        </select>
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-brand text-brand-foreground text-sm font-semibold"><Plus className="size-4" /> Task</button>
      </div>

      {adding && (
        <div className="mb-3 p-3 border border-brand rounded-xl bg-brand-soft/30 grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto_auto] gap-2">
          <input autoFocus placeholder="Task title" value={newItem.title} onChange={(e) => setNewItem({ ...newItem, title: e.target.value })} className="px-3 py-2 bg-background border border-border rounded-lg text-sm" />
          <select value={newItem.item_type} onChange={(e) => setNewItem({ ...newItem, item_type: e.target.value })} className="px-2 py-2 bg-background border border-border rounded-lg text-sm">
            {Object.entries(ITEM_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <input type="number" value={newItem.duration_minutes} onChange={(e) => setNewItem({ ...newItem, duration_minutes: +e.target.value })} className="w-20 px-2 py-2 bg-background border border-border rounded-lg text-sm" />
          <input type="date" value={newItem.scheduled_date} onChange={(e) => setNewItem({ ...newItem, scheduled_date: e.target.value })} className="px-2 py-2 bg-background border border-border rounded-lg text-sm" />
          <div className="flex gap-1">
            <button onClick={() => { if (newItem.title) { onAdd({ ...newItem, description: encodeItem({ priority: "medium" }), completed: false }); setAdding(false); setNewItem({ ...newItem, title: "" }); } }}
              className="px-3 py-2 rounded-lg bg-brand text-brand-foreground text-sm font-semibold">Add</button>
            <button onClick={() => setAdding(false)} className="px-3 py-2 rounded-lg border border-border text-sm">Cancel</button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-muted-foreground">No tasks match.</div>
      ) : (
        <ul className="divide-y divide-border">
          {filtered.map((it: any) => {
            const M = ITEM_META[it.item_type as ItemType] ?? ITEM_META.study;
            const P = it.meta?.priority ? PRIORITY_META[it.meta.priority as Priority] : null;
            return (
              <li key={it.id} className={`flex items-center gap-3 py-3 group ${it.completed ? "opacity-60" : ""}`}>
                <GripVertical className="size-3.5 text-muted-foreground cursor-grab opacity-0 group-hover:opacity-100" />
                <button onClick={() => onToggle(it)} className={`size-5 shrink-0 rounded border ${it.completed ? "bg-success border-success" : "border-border hover:border-brand"}`}>
                  {it.completed && <Check className="size-3.5 text-success-foreground mx-auto" />}
                </button>
                <span className={`size-8 grid place-items-center rounded-lg shrink-0 ${M.color}`}><M.icon className="size-4" /></span>
                {editingId === it.id ? (
                  <input autoFocus defaultValue={it.title}
                    onBlur={(e) => { setEditingId(null); if (e.target.value !== it.title) onUpdate(it.id, { title: e.target.value }); }}
                    onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                    className="flex-1 px-2 py-1 bg-background border border-brand rounded text-sm" />
                ) : (
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-semibold truncate ${it.completed ? "line-through" : ""}`}>
                      {it.meta?.pinned && <Pin className="inline size-3 text-brand mr-1" />}
                      {it.meta?.favorite && <Star className="inline size-3 text-warning fill-warning mr-1" />}
                      {it.title}
                    </div>
                    <div className="text-[10px] text-muted-foreground flex items-center gap-2">
                      <span>{new Date(it.scheduled_date).toLocaleDateString()}</span>
                      <span>· {it.duration_minutes}m</span>
                      {P && <span className={`px-1.5 py-0.5 rounded-full font-bold ${P.color}`}>{P.label}</span>}
                      {it.meta?.tags?.map((t: string) => <span key={t} className="px-1.5 py-0.5 rounded-full bg-muted">{t}</span>)}
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                  <button onClick={() => onUpdate(it.id, { description: encodeItem({ ...it.meta, pinned: !it.meta?.pinned }) })} className="size-7 grid place-items-center rounded hover:bg-muted"><Pin className="size-3.5" /></button>
                  <button onClick={() => onUpdate(it.id, { description: encodeItem({ ...it.meta, favorite: !it.meta?.favorite }) })} className="size-7 grid place-items-center rounded hover:bg-muted"><Star className="size-3.5" /></button>
                  <button onClick={() => setEditingId(it.id)} className="size-7 grid place-items-center rounded hover:bg-muted"><Pencil className="size-3.5" /></button>
                  <button onClick={() => onDuplicate(it)} className="size-7 grid place-items-center rounded hover:bg-muted"><Copy className="size-3.5" /></button>
                  <button onClick={() => onDelete(it.id)} className="size-7 grid place-items-center rounded hover:bg-destructive/15 hover:text-destructive"><Trash2 className="size-3.5" /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ---------------- Analytics ----------------
function AnalyticsView({ items, meta }: { items: any[]; meta: PlanMeta }) {
  const done = items.filter((i) => i.completed);
  const total = items.length;
  const totalMin = items.reduce((s, i) => s + i.duration_minutes, 0);
  const doneMin = done.reduce((s, i) => s + i.duration_minutes, 0);
  const completion = total ? Math.round((done.length / total) * 100) : 0;
  const readiness = Math.min(100, Math.round(completion * 0.6 + (meta.exam_date ? 40 - Math.min(40, daysUntil(meta.exam_date)) : 20)));

  // distribution by type
  const dist: Record<string, number> = {};
  items.forEach((i) => { dist[i.item_type] = (dist[i.item_type] || 0) + i.duration_minutes; });
  const distEntries = Object.entries(dist).sort((a, b) => b[1] - a[1]);

  // weekly progress (last 4 weeks)
  const weeks: { label: string; done: number; total: number }[] = [];
  const now = new Date();
  for (let w = 3; w >= 0; w--) {
    const end = new Date(now); end.setDate(end.getDate() - w * 7);
    const start = new Date(end); start.setDate(start.getDate() - 6);
    const wItems = items.filter((i) => { const d = new Date(i.scheduled_date); return d >= start && d <= end; });
    weeks.push({ label: `W${4 - w}`, done: wItems.filter((i) => i.completed).length, total: wItems.length });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Exam readiness" icon={Trophy}>
        <div className="text-center py-4">
          <div className="font-heading text-5xl font-black bg-gradient-to-br from-brand to-purple-500 bg-clip-text text-transparent">{readiness}%</div>
          <div className="text-xs text-muted-foreground mt-2">{readiness > 75 ? "On track 🚀" : readiness > 40 ? "Keep pushing 💪" : "Pick up the pace ⏳"}</div>
        </div>
        <Bar value={readiness} />
      </Card>

      <Card title="Overall progress" icon={TrendingUp}>
        <div className="grid grid-cols-3 gap-3 text-center">
          <Mini label="Tasks" value={`${done.length}/${total}`} />
          <Mini label="Hours done" value={Math.round(doneMin / 60)} />
          <Mini label="Hours left" value={Math.round((totalMin - doneMin) / 60)} />
        </div>
        <div className="mt-3"><Bar value={completion} /></div>
      </Card>

      <Card title="Study time distribution" icon={BarChart3}>
        {distEntries.length === 0 ? <div className="text-sm text-muted-foreground py-6 text-center">No data yet.</div> :
          <ul className="space-y-2">
            {distEntries.map(([k, v]) => {
              const M = ITEM_META[k as ItemType] ?? ITEM_META.study;
              const pct = Math.round((v / totalMin) * 100);
              return (
                <li key={k}>
                  <div className="flex items-center justify-between text-xs mb-0.5"><span className="flex items-center gap-1.5"><M.icon className="size-3.5" /> {M.label}</span><span>{Math.round(v / 60)}h · {pct}%</span></div>
                  <Bar value={pct} />
                </li>
              );
            })}
          </ul>}
      </Card>

      <Card title="Weekly progress" icon={CalendarDays}>
        <div className="grid grid-cols-4 gap-2 items-end h-32">
          {weeks.map((w) => {
            const pct = w.total ? (w.done / w.total) * 100 : 0;
            return (
              <div key={w.label} className="flex flex-col items-center justify-end gap-1">
                <div className="w-full rounded-t bg-gradient-to-t from-brand to-purple-500" style={{ height: `${Math.max(4, pct)}%` }} />
                <div className="text-[10px] text-muted-foreground">{w.label}</div>
                <div className="text-[10px] font-bold">{w.done}/{w.total}</div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Topics completed" icon={CheckCircle2}>
        <div className="font-heading text-3xl font-bold">{done.filter((i) => i.item_type === "study").length}</div>
        <div className="text-xs text-muted-foreground">of {items.filter((i) => i.item_type === "study").length} study sessions</div>
      </Card>

      <Card title="Consistency score" icon={Flame}>
        <div className="font-heading text-3xl font-bold">{Math.min(100, Math.round(completion + (done.length > 7 ? 10 : 0)))}<span className="text-base text-muted-foreground">/100</span></div>
        <div className="text-xs text-muted-foreground">Based on days active and tasks done</div>
      </Card>
    </div>
  );
}

function Card({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  return (
    <div className="p-5 bg-card border border-border rounded-3xl">
      <div className="flex items-center gap-2 mb-3 text-sm font-bold"><Icon className="size-4 text-brand" /> {title}</div>
      {children}
    </div>
  );
}

function Bar({ value }: { value: number }) {
  return <div className="h-1.5 bg-muted rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-brand to-purple-500 transition-all" style={{ width: `${value}%` }} /></div>;
}
