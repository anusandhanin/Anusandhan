/**
 * Raman Dashboard Widgets — independent, resilient dashboard tiles.
 *
 * Each widget:
 *  · Is self-contained (its own query, its own empty state).
 *  · Is wrapped by <WidgetFrame> at the dashboard level so a widget
 *    failure surfaces inline without crashing the dashboard.
 *  · Uses existing Supabase tables (nova_sessions, pdf_documents) and
 *    the existing RamanContext / entitlement engine — no new APIs.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, MessageSquare, FileText, Brain, Sparkles, Crown,
  Lightbulb, Play, Compass, GraduationCap, BookOpen, Flame, Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { checkEntitlement } from "@/integrations/entitlements";
import { WidgetEmpty } from "./widget-frame";

function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "Still up";
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  if (h < 22) return "Good Evening";
  return "Good Night";
}

/** Welcome — greeting, exam, streak, on-track %, resume CTA. */
export function WelcomeWidget() {
  const { user } = useAuth();
  const { exam, si } = useRamanContext();
  const streak = si?.performance?.streak?.current ?? 0;
  const targetMin = 60;
  const doneMin = Math.min(targetMin, Math.round(((si as any)?.performance?.today_minutes ?? 0)));
  const pct = Math.round((doneMin / targetMin) * 100);
  const name = (user as any)?.user_metadata?.full_name?.split(" ")[0]
    ?? (user as any)?.email?.split("@")[0]
    ?? "there";
  return (
    <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/5 via-card to-card p-6 md:p-8 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{greeting()}</div>
          <h1 className="mt-1 font-heading text-2xl sm:text-3xl font-bold tracking-tight truncate">{name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {exam
              ? <>Continue your <span className="font-semibold text-foreground">{exam.short_name ?? exam.name}</span> preparation.</>
              : <>Pick an exam and let's get started.</>}
            {pct > 0 && <> Today you're <span className="font-semibold text-foreground">{pct}% on track</span>.</>}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            {streak > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-600 dark:text-amber-400">
                <Flame className="size-3" aria-hidden="true" /> {streak}-day streak
              </span>
            )}
            {exam && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-primary">
                <GraduationCap className="size-3" aria-hidden="true" /> {exam.short_name ?? exam.name}
              </span>
            )}
          </div>
        </div>
        <Link
          to="/raman/tutor"
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm font-semibold text-background transition hover:opacity-90"
        >
          <Play className="size-4" aria-hidden="true" /> Quick resume
        </Link>
      </div>
      {targetMin > 0 && (
        <div className="mt-5">
          <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Today's target</span>
            <span>{doneMin} / {targetMin} min</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${pct}%` }}
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/** Continue Learning — active session card or a fresh-start CTA. */
export function ContinueLearningWidget() {
  const { user } = useAuth();
  const { chapter } = useRamanContext();
  const q = useQuery({
    queryKey: ["raman-dash-continue", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nova_sessions")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (q.isLoading) return <div className="h-16 animate-pulse rounded-lg bg-muted" />;
  const s = q.data;
  if (!s) {
    return (
      <WidgetEmpty
        title="Start a new conversation"
        body={chapter?.label ? `Ask Raman anything about ${chapter.label}.` : "Ask Raman anything — text, PDFs, images or math."}
        cta={<Link to="/raman/tutor" className="inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1.5 text-xs font-semibold text-background">
          <MessageSquare className="size-3.5" /> Start chat
        </Link>}
      />
    );
  }
  const mins = Math.max(1, Math.round((Date.now() - new Date(s.updated_at).getTime()) / 60000));
  return (
    <Link
      to="/raman/tutor"
      search={{ session: s.id } as any}
      className="group block rounded-xl border border-border/60 bg-background p-4 hover:border-primary/40 hover:shadow-sm transition"
    >
      <div className="text-xs text-muted-foreground">Continue where you left off</div>
      <div className="mt-0.5 font-semibold truncate">{s.title || "Untitled conversation"}</div>
      <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><Clock className="size-3" /> {mins}m ago</span>
      </div>
      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
        Resume <ArrowRight className="size-3 transition group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

/** Today's AI Brief — concise, deterministic summary from RamanContext. */
export function AIBriefWidget() {
  const { si, exam, chapter } = useRamanContext();
  const weak = si?.mastery?.weak?.[0]?.title;
  const rec = si?.recommendations?.[0];
  const streak = si?.performance?.streak?.current ?? 0;
  const est = rec?.estimated_minutes ?? 25;
  const parts: string[] = [];
  if (streak > 0) parts.push(`You're on a ${streak}-day streak.`);
  if (weak) parts.push(`Your weakest concept right now is ${weak}.`);
  if (rec?.title) parts.push(`Next up: ${rec.title}.`);
  else if (chapter?.label) parts.push(`Continue with ${chapter.label}.`);
  parts.push(`Estimated study time today: ~${est} minutes.`);
  if (!parts.length) parts.push(exam ? `Attempt a short diagnostic on ${exam.short_name ?? exam.name} so Raman can personalize your brief.` : "Pick your exam so Raman can build your first brief.");
  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-foreground/90">{parts.join(" ")}</p>
      <div className="flex flex-wrap gap-2">
        {weak && (
          <Link to="/raman/tutor" className="rounded-full border border-border bg-background px-3 py-1 text-xs hover:bg-muted transition">
            Revise {weak}
          </Link>
        )}
        <Link to="/raman/planner" className="rounded-full border border-border bg-background px-3 py-1 text-xs hover:bg-muted transition">
          Plan today
        </Link>
      </div>
    </div>
  );
}

/** Recent Chats — last 3–5 conversations. */
export function RecentChatsWidget() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["raman-dash-recent-chats", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nova_sessions")
        .select("id, title, updated_at, subject")
        .order("updated_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
  });
  if (q.isLoading) return <div className="h-24 animate-pulse rounded bg-muted" />;
  const rows = q.data ?? [];
  if (!rows.length) {
    return <WidgetEmpty
      title="No conversations yet"
      body="Start your first conversation with Raman."
      cta={<Link to="/raman/tutor" className="inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1.5 text-xs font-semibold text-background">Ask Raman</Link>}
    />;
  }
  return (
    <ul className="divide-y divide-border/60">
      {rows.map((r: any) => (
        <li key={r.id}>
          <Link
            to="/raman/tutor"
            search={{ session: r.id } as any}
            className="flex items-center gap-3 py-2.5 group"
          >
            <div className="size-8 rounded-lg bg-primary/10 grid place-items-center shrink-0">
              <MessageSquare className="size-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium truncate">{r.title || "Untitled"}</div>
              <div className="text-[11px] text-muted-foreground truncate">
                {r.subject ? `${r.subject} · ` : ""}{new Date(r.updated_at).toLocaleDateString()}
              </div>
            </div>
            <ArrowRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Recent Uploads — last few PDFs. */
export function RecentUploadsWidget() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["raman-dash-uploads", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pdf_documents")
        .select("id, title, file_name, subject, updated_at")
        .order("updated_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
  });
  if (q.isLoading) return <div className="h-24 animate-pulse rounded bg-muted" />;
  const rows = q.data ?? [];
  if (!rows.length) {
    return <WidgetEmpty
      title="No uploads yet"
      body="Upload your first PDF to ask Raman questions from it."
      cta={<Link to="/raman/uploads" className="inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1.5 text-xs font-semibold text-background">Upload PDF</Link>}
    />;
  }
  return (
    <ul className="divide-y divide-border/60">
      {rows.map((r: any) => (
        <li key={r.id}>
          <Link to="/raman/uploads" className="flex items-center gap-3 py-2.5 group">
            <div className="size-8 rounded-lg bg-muted grid place-items-center shrink-0">
              <FileText className="size-4 text-foreground/70" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium truncate">{r.title || r.file_name}</div>
              <div className="text-[11px] text-muted-foreground truncate">
                {r.subject ? `${r.subject} · ` : ""}{new Date(r.updated_at).toLocaleDateString()}
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Learning Memory — mastered / needs revision / new. */
export function LearningMemoryWidget() {
  const { si } = useRamanContext();
  const mastered = (si?.mastery?.strong ?? []).slice(0, 3);
  const revise = (si?.mastery?.weak ?? []).slice(0, 3);
  const learning = (si?.mastery?.recently_improved ?? []).slice(0, 3);
  const empty = !mastered.length && !revise.length && !learning.length;
  if (empty) {
    return <WidgetEmpty
      title="Learning memory is empty"
      body="Attempt a few questions and Raman will remember your strong and weak concepts."
    />;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <MemoryColumn tone="strong" title="Recently mastered" items={mastered} />
      <MemoryColumn tone="weak" title="Needs revision" items={revise} />
      <MemoryColumn tone="new" title="Newly learned" items={learning} />
    </div>
  );
}
function MemoryColumn({ tone, title, items }: { tone: "strong" | "weak" | "new"; title: string; items: Array<{ id?: string; title?: string }> }) {
  const toneClass = tone === "strong"
    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
    : tone === "weak"
      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
      : "bg-primary/10 text-primary";
  return (
    <div className="rounded-xl border border-border/60 p-3">
      <div className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${toneClass}`}>{title}</div>
      <ul className="mt-2 space-y-1 text-sm">
        {items.length ? items.map((c, i) => (
          <li key={c.id ?? i} className="truncate">· {c.title ?? "Untitled concept"}</li>
        )) : <li className="text-xs text-muted-foreground">Nothing here yet.</li>}
      </ul>
    </div>
  );
}

/** AI Recommendations — top 3 personalized actions. */
export function RecommendationsWidget() {
  const { si } = useRamanContext();
  const recs = (si?.recommendations ?? []).slice(0, 3);
  if (!recs.length) {
    return <WidgetEmpty
      title="No recommendations yet"
      body="Study a bit and Raman will suggest what to focus on next."
    />;
  }
  return (
    <ul className="space-y-2">
      {recs.map((r: any, i: number) => (
        <li key={r.id ?? i}>
          <Link
            to={r.href ?? "/raman/tutor"}
            className="group flex items-start gap-3 rounded-xl border border-border/60 bg-background p-3 hover:border-primary/40 transition"
          >
            <div className="size-8 rounded-lg bg-amber-500/10 grid place-items-center shrink-0">
              <Lightbulb className="size-4 text-amber-500" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold truncate">{r.title ?? "Personalized action"}</div>
              {r.reason && <div className="text-[11px] text-muted-foreground line-clamp-2">{r.reason}</div>}
            </div>
            <ArrowRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition mt-1.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Mentor Preview — tasteful upsell for free users; deep link for premium. */
export function MentorPreviewWidget() {
  const { user } = useAuth();
  const { si } = useRamanContext();
  const weakCount = (si?.mastery?.weak ?? []).length;
  const q = useQuery({
    queryKey: ["entitlement", "raman.pro_models", user?.id],
    enabled: !!user?.id,
    staleTime: 60_000,
    queryFn: () => checkEntitlement(user!.id, { key: "raman.pro_models" }),
  });
  const isPremium = !!q.data?.allowed;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-50 to-violet-50 dark:from-amber-950/20 dark:to-violet-950/20 p-5">
      <div className="flex items-start gap-3">
        <div className="size-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white grid place-items-center shrink-0">
          <Crown className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
            <Sparkles className="size-3" /> {isPremium ? "Your Mentor" : "Premium"}
          </div>
          <h3 className="mt-1 font-heading text-lg font-bold">Raman Mentor</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            AI has identified <span className="font-semibold text-foreground">{Math.max(3, weakCount)} weak areas</span> and can build a personalized recovery plan.
          </p>
          {!isPremium && (
            <div aria-hidden className="my-3 space-y-1.5 select-none blur-[3px]">
              <div className="h-2 rounded bg-foreground/20 w-11/12" />
              <div className="h-2 rounded bg-foreground/20 w-9/12" />
              <div className="h-2 rounded bg-foreground/20 w-10/12" />
            </div>
          )}
          <Link
            to={isPremium ? "/raman/mentor" : "/pricing"}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5 text-xs font-semibold text-background"
          >
            {isPremium ? (<><Compass className="size-3.5" /> Open Mentor</>) : (<><Crown className="size-3.5" /> Upgrade to unlock</>)}
          </Link>
        </div>
      </div>
    </div>
  );
}

// small icon re-export so callers can group by icon in shortcut list
export { Brain, BookOpen };
