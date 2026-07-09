import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Sparkles, MessageSquare, Brain, Compass, CalendarRange,
  UploadCloud, Lightbulb, ArrowRight, Flame, BookOpen, GraduationCap,
  History,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { DesktopRamanWorkspace } from "@/components/raman/desktop-raman-workspace";

export const Route = createFileRoute("/_authenticated/raman/")({
  head: () => ({ meta: [{ title: "Raman Dashboard — Anusandhan" }] }),
  component: RamanDashboard,
});


function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-border/60 bg-card p-5 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

function Chip({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "primary" | "warn" }) {
  const tones: Record<string, string> = {
    default: "bg-muted text-muted-foreground",
    primary: "bg-primary/10 text-primary",
    warn: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

function RamanDashboard() {
  const { user } = useAuth();
  const { exam, chapter, si, loading } = useRamanContext();
  const weakest = si?.mastery?.weak?.[0]?.title ?? null;
  const streak = si?.performance?.streak?.current ?? 0;
  const recommendation = si?.recommendations?.[0] ?? null;

  const lastSessionQ = useQuery({
    queryKey: ["raman-last-session", user?.id],
    enabled: !!user,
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
  const lastSession = lastSessionQ.data;


  return (
    <>
      <div className="hidden lg:block">
        <DesktopRamanWorkspace />
      </div>
      <div className="space-y-6 lg:hidden">
      {/* Welcome header */}
      <div className="rounded-3xl border border-border/60 bg-gradient-to-br from-primary/5 via-transparent to-purple-500/5 p-6 md:p-8">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="size-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-md">
                <Sparkles className="size-5 text-white" />
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Welcome back</div>
                <h1 className="text-2xl font-bold">I'm Raman. I've been keeping up.</h1>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {exam && <Chip tone="primary"><GraduationCap className="size-3" /> {exam.short_name ?? exam.name}</Chip>}
              {chapter?.label && <Chip><BookOpen className="size-3" /> {chapter.label}</Chip>}
              {streak > 0 && <Chip tone="warn"><Flame className="size-3" /> {streak}-day streak</Chip>}
              {!exam && !chapter && !loading && <Chip>No context yet — pick an exam to get started</Chip>}
            </div>
          </div>
          <Link
            to="/raman/tutor"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-semibold shadow-md hover:shadow-lg transition"
          >
            <MessageSquare className="size-4" /> Continue conversation
          </Link>
        </div>
      </div>

      {/* Grid: recommendation + next actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <div className="flex items-center gap-2 mb-2">
            <Lightbulb className="size-4 text-amber-500" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Today's insight</h2>
          </div>
          {recommendation ? (
            <p className="text-base leading-relaxed">{recommendation.reason ?? recommendation.title}</p>
          ) : weakest ? (
            <p className="text-base leading-relaxed">
              You've had trouble with <span className="font-semibold text-foreground">{weakest}</span> lately. Want to work on it together?
            </p>
          ) : (
            <p className="text-base leading-relaxed text-muted-foreground">
              Once you attempt a few questions, I'll surface personalized insights here.
            </p>
          )}
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-3">
            <History className="size-4 text-primary" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Continue last conversation</h2>
          </div>
          {lastSession ? (
            <Link
              to="/raman/tutor"
              search={{ session: lastSession.id } as any}
              className="group block"
            >
              <div className="text-sm font-semibold truncate">{lastSession.title}</div>
              <div className="text-[11px] text-muted-foreground">{new Date(lastSession.updated_at).toLocaleString()}</div>
              <span className="mt-2 inline-flex items-center gap-1 text-xs text-primary group-hover:underline">
                Resume <ArrowRight className="size-3 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ) : (
            <Link to="/raman/tutor" className="group inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Start your first chat <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Link>
          )}
        </Card>

      </div>

      {/* Quick access rail */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: "/raman/tutor", label: "Ask a question", desc: "Chat, PDFs, images, math", icon: Sparkles },
          { to: "/raman/mentor", label: "Mentor plan", desc: "Recovery, DNA, readiness", icon: Compass, badge: "Premium" },
          { to: "/raman/planner", label: "Plan today", desc: "Daily, weekly, revision", icon: CalendarRange },
          { to: "/raman/uploads", label: "Your uploads", desc: "PDFs and notes", icon: UploadCloud },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link
              key={q.to}
              to={q.to}
              className="group rounded-2xl border border-border/60 bg-card p-4 hover:border-primary/40 hover:shadow-md transition"
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon className="size-4 text-primary" />
                <span className="text-sm font-semibold">{q.label}</span>
                {q.badge && <span className="ml-auto rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">{q.badge}</span>}
              </div>
              <p className="text-xs text-muted-foreground">{q.desc}</p>
            </Link>
          );
        })}
      </div>

      {/* Suggested questions */}
      <Card>
        <div className="flex items-center gap-2 mb-3">
          <Brain className="size-4 text-primary" />
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Suggested questions</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            weakest ? `Explain ${weakest} in simple terms` : "What should I study next?",
            chapter?.label ? `Quiz me on ${chapter.label}` : "Give me a diagnostic quiz",
            exam ? `Summarize ${exam.short_name ?? exam.name} pattern` : "Help me pick an exam",
            "Build a revision plan for this week",
          ].map((q) => (
            <Link
              key={q}
              to="/raman/tutor"
              className="rounded-full border border-border/60 bg-background px-3 py-1.5 text-sm hover:border-primary/40 hover:bg-primary/5 transition"
            >
              {q}
            </Link>
          ))}
        </div>
      </Card>
      </div>
    </>
  );
}
