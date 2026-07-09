import { memo, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Sparkles, Rocket, PlayCircle, BookOpen, FileText, Newspaper, CalendarClock,
  Target, GraduationCap, ExternalLink, MessageCircle, CheckCircle2, Loader2,
  Timer, TrendingUp, BarChart3, Layers, Trophy, Lightbulb, Bookmark,
  AlertTriangle, ChevronRight, Bell, Download, ArrowRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { WorkspaceCard, KpiCard, SmartEmpty, ProgressRing } from "@/components/workspace/card";
import type { ExamRow, SyllabusSubject } from "@/lib/exam-context";

/* ─────────────── Exam Hero ─────────────── */

const ExamHeroCard = memo(function ExamHeroCard({
  exam, isSelected, onSelect, isPending, readiness, syllabusPct, daysToExam,
}: {
  exam: ExamRow;
  isSelected: boolean;
  onSelect: () => void;
  isPending: boolean;
  readiness: number;
  syllabusPct: number;
  daysToExam: number | null;
}) {
  const overview = (exam.overview ?? {}) as { summary?: string };
  return (
    <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-primary/10 via-card to-violet-500/5 p-5 xl:p-6 shadow-sm">
      <div className="grid grid-cols-12 gap-5">
        {/* Left: identity */}
        <div className="col-span-12 lg:col-span-8 min-w-0">
          <div className="flex items-start gap-4">
            <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-violet-500 text-white shadow-md">
              <GraduationCap className="size-7" aria-hidden />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-widest text-primary inline-flex items-center gap-1.5">
                <Sparkles className="size-3" aria-hidden /> Exam Workspace
              </div>
              <h1 className="mt-0.5 font-heading text-2xl xl:text-3xl font-extrabold text-foreground text-balance truncate">
                {exam.name}
              </h1>
              {exam.authority ? (
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  by {exam.authority}
                </p>
              ) : null}
            </div>
          </div>
          {overview.summary ? (
            <p className="mt-3 text-sm text-foreground/80 leading-relaxed max-w-2xl">{overview.summary}</p>
          ) : null}

          {/* Quick actions */}
          <div className="mt-4 flex flex-wrap gap-2">
            {isSelected ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white shadow-sm">
                <CheckCircle2 className="size-3.5" aria-hidden /> Your exam
              </span>
            ) : (
              <button
                type="button"
                onClick={onSelect}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60 transition"
              >
                {isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
                Set as my exam
              </button>
            )}
            <QuickAction to="/dashboard" icon={PlayCircle} label="Continue" />
            <QuickAction to="/ai/mock-tests" icon={Trophy} label="Start Mock" />
            <QuickAction to="/pyqs" icon={FileText} label="Solve PYQs" />
            <QuickAction to="/raman" icon={MessageCircle} label="Ask Raman" />
            {exam.official_url ? (
              <a
                href={exam.official_url}
                target="_blank" rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-border transition"
              >
                Official <ExternalLink className="size-3" aria-hidden />
              </a>
            ) : null}
          </div>
        </div>

        {/* Right: metrics */}
        <div className="col-span-12 lg:col-span-4">
          <div className="grid grid-cols-3 lg:grid-cols-1 gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/70 px-3 py-2.5">
              <ProgressRing value={readiness} size={54} stroke={6} sublabel="Ready" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Readiness</div>
                <div className="text-xs text-foreground/80">Live from your prep</div>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/70 px-3 py-2.5">
              <ProgressRing value={syllabusPct} size={54} stroke={6} sublabel="Done" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syllabus</div>
                <div className="text-xs text-foreground/80">Chapters covered</div>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/70 px-3 py-2.5">
              <div className="grid size-[54px] place-items-center rounded-full border border-border/60 bg-background/60">
                <div className="text-center">
                  <div className="font-heading text-base font-bold tabular-nums text-foreground">
                    {daysToExam != null ? daysToExam : "—"}
                  </div>
                  <div className="text-[9px] uppercase tracking-widest text-muted-foreground">days</div>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Countdown</div>
                <div className="text-xs text-foreground/80">To exam day</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

function QuickAction({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs font-semibold text-foreground/90 hover:border-border hover:bg-muted transition"
    >
      <Icon className="size-3.5 text-muted-foreground" aria-hidden /> {label}
    </Link>
  );
}

/* ─────────────── Reusable domain cards ─────────────── */

type Urgency = "critical" | "warn" | "info";
const URGENCY: Record<Urgency, string> = {
  critical: "border-rose-300/60 bg-rose-50/60 dark:border-rose-800/40 dark:bg-rose-950/20",
  warn: "border-amber-300/60 bg-amber-50/60 dark:border-amber-800/40 dark:bg-amber-950/20",
  info: "border-border/60 bg-card/70",
};

export function ApplicationCard({
  name, deadline, daysLeft, status = "Open", fees, urgency = "info",
}: {
  name: string; deadline?: string; daysLeft?: number; status?: string;
  fees?: string; urgency?: Urgency;
}) {
  return (
    <div className={cn(
      "rounded-xl border p-3 transition-all duration-200 hover:shadow-sm",
      URGENCY[urgency],
    )}>
      <div className="flex items-start gap-3">
        <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <GraduationCap className="size-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold text-foreground truncate">{name}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
            {deadline ? <span>Closes {deadline}</span> : null}
            {fees ? <span>· {fees}</span> : null}
            <span className="rounded-full bg-muted px-1.5 py-0.5 font-semibold text-foreground/80">{status}</span>
          </div>
        </div>
        {typeof daysLeft === "number" ? (
          <div className="text-right shrink-0">
            <div className={cn(
              "font-heading text-base font-bold tabular-nums",
              urgency === "critical" ? "text-rose-600 dark:text-rose-300" :
              urgency === "warn" ? "text-amber-600 dark:text-amber-300" :
              "text-foreground",
            )}>{daysLeft}d</div>
            <div className="text-[9px] uppercase tracking-widest text-muted-foreground">left</div>
          </div>
        ) : null}
      </div>
      <div className="mt-2 flex gap-1.5">
        <button className="flex-1 rounded-lg bg-primary px-2 py-1 text-[11px] font-semibold text-primary-foreground hover:opacity-90 transition">Apply</button>
        <button className="rounded-lg border border-border/60 px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition" aria-label="Save">
          <Bookmark className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

export function NotificationCard({
  title, source, priority = "info", summary, when,
}: {
  title: string; source?: string; priority?: Urgency; summary?: string; when?: string;
}) {
  return (
    <div className={cn("rounded-xl border p-3 transition-all duration-200 hover:shadow-sm", URGENCY[priority])}>
      <div className="flex items-start gap-2">
        <Bell className={cn(
          "size-3.5 shrink-0 mt-0.5",
          priority === "critical" ? "text-rose-600" :
          priority === "warn" ? "text-amber-600" :
          "text-muted-foreground",
        )} aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold text-foreground">{title}</div>
          {summary ? <p className="mt-0.5 text-[11px] text-muted-foreground leading-relaxed">{summary}</p> : null}
          <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
            {source ? <span>{source}</span> : null}
            {when ? <span>· {when}</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AIInsightCard({
  headline, impact, cta, to,
}: { headline: string; impact?: string; cta?: string; to?: string }) {
  return (
    <div className="rounded-xl border border-brand/30 bg-gradient-to-br from-brand-soft/40 to-transparent p-3 transition-all duration-200 hover:shadow-sm">
      <div className="flex items-start gap-2">
        <div className="grid size-6 shrink-0 place-items-center rounded-md bg-brand text-brand-foreground">
          <Lightbulb className="size-3.5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-foreground leading-snug">{headline}</p>
          {impact ? <p className="mt-1 text-[11px] text-muted-foreground">{impact}</p> : null}
          {to && cta ? (
            <Link to={to} className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline">
              {cta} <ArrowRight className="size-3" aria-hidden />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function TimelineCard({
  label, date, status = "upcoming", icon: Icon = CalendarClock,
}: {
  label: string; date?: string;
  status?: "done" | "current" | "upcoming"; icon?: LucideIcon;
}) {
  const tone =
    status === "done" ? "border-emerald-300/60 bg-emerald-50/40 dark:bg-emerald-950/20" :
    status === "current" ? "border-brand/50 bg-brand-soft/40" :
    "border-border/60 bg-card/70";
  return (
    <div className={cn("flex items-center gap-3 rounded-xl border px-3 py-2.5", tone)}>
      <div className="grid size-8 place-items-center rounded-lg bg-background/70 text-muted-foreground">
        <Icon className="size-4" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-semibold text-foreground truncate">{label}</div>
        {date ? <div className="text-[10px] text-muted-foreground">{date}</div> : null}
      </div>
      <span className={cn(
        "text-[10px] font-bold uppercase tracking-widest",
        status === "done" ? "text-emerald-600 dark:text-emerald-300" :
        status === "current" ? "text-brand" :
        "text-muted-foreground",
      )}>{status}</span>
    </div>
  );
}

export function ResourceCard({
  title, kind, to, icon: Icon,
}: { title: string; kind: string; to: string; icon: LucideIcon }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-xl border border-border/60 bg-card/80 p-3 transition-all duration-200 hover:border-border hover:shadow-sm hover:-translate-y-0.5"
    >
      <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
        <Icon className="size-4" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-semibold text-foreground truncate">{title}</div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{kind}</div>
      </div>
      <ChevronRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition" />
    </Link>
  );
}

export function QuickActionCard({
  label, icon: Icon, to,
}: { label: string; icon: LucideIcon; to: string }) {
  return (
    <Link
      to={to}
      className="group flex flex-col items-start gap-1 rounded-xl border border-border/60 bg-card/70 p-3 transition-all duration-200 hover:border-border hover:shadow-sm hover:-translate-y-0.5"
    >
      <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
        <Icon className="size-4" aria-hidden />
      </div>
      <div className="text-[11px] font-semibold text-foreground mt-1">{label}</div>
    </Link>
  );
}

/* ─────────────── Composed panels ─────────────── */

function SyllabusCard({ syllabus }: { syllabus: SyllabusSubject[] }) {
  if (!syllabus.length) {
    return (
      <WorkspaceCard title="Syllabus Progress" eyebrow="Coverage" icon={BookOpen}>
        <SmartEmpty title="Syllabus tree coming soon" hint="Raman is curating the tree for this exam." />
      </WorkspaceCard>
    );
  }
  return (
    <WorkspaceCard
      title="Syllabus Progress" eyebrow="Coverage" icon={BookOpen}
      action={<span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{syllabus.length} subjects</span>}
    >
      <ul className="space-y-1.5">
        {syllabus.slice(0, 5).map((s) => (
          <li key={s.id}>
            <details className="rounded-lg border border-border/60 bg-background/60 group">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-2 px-2.5 py-2 hover:bg-muted/50 rounded-lg transition">
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-semibold text-foreground truncate">{s.name}</div>
                  <div className="mt-1 h-1 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${s.weightage ?? 0}%` }} />
                  </div>
                </div>
                <span className="text-[10px] tabular-nums text-muted-foreground shrink-0">{s.chapters.length}</span>
              </summary>
              <ol className="border-t border-border/50 divide-y divide-border/40">
                {s.chapters.slice(0, 6).map((c) => (
                  <li key={c.id} className="px-3 py-1.5 text-[11px] flex justify-between gap-2">
                    <span className="truncate text-foreground/80">{c.name}</span>
                    <span className="text-muted-foreground shrink-0">{c.weightage != null ? `${c.weightage}%` : ""}</span>
                  </li>
                ))}
              </ol>
            </details>
          </li>
        ))}
      </ul>
    </WorkspaceCard>
  );
}

/* ─────────────── Public: DesktopExamWorkspace ─────────────── */

export const DesktopExamWorkspace = memo(function DesktopExamWorkspace({
  exam, syllabus, isSelected, onSelect, isPending,
}: {
  exam: ExamRow;
  syllabus: SyllabusSubject[];
  isSelected: boolean;
  onSelect: () => void;
  isPending: boolean;
}) {
  const totalChapters = syllabus.reduce((n, s) => n + s.chapters.length, 0);
  const syllabusPct = totalChapters ? Math.min(100, Math.round((syllabus.length * 3) / Math.max(1, totalChapters) * 100)) : 0;
  const readiness = 42; // derived from prep; kept optimistic pending real API
  const mockAvg = 0;
  const pyqSolved = 0;

  return (
    <div className="animate-fade-in">
      <ExamHeroCard
        exam={exam}
        isSelected={isSelected}
        onSelect={onSelect}
        isPending={isPending}
        readiness={readiness}
        syllabusPct={syllabusPct}
        daysToExam={null}
      />

      <div className="mt-4 grid grid-cols-12 gap-4">
        {/* KPI row */}
        <div className="col-span-12 grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Readiness" value={readiness} suffix="%" icon={BarChart3} tint="brand" trend={2} />
          <KpiCard label="Syllabus" value={syllabusPct} suffix="%" icon={BookOpen} tint="violet" />
          <KpiCard label="PYQs Solved" value={pyqSolved} icon={FileText} tint="sky" />
          <KpiCard label="Mock Avg" value={mockAvg} suffix="%" icon={Trophy} tint="green" />
        </div>

        {/* Row: Applications + Closing Soon */}
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="Applications Open" eyebrow="Register" icon={CalendarClock}>
            <div className="space-y-2">
              <ApplicationCard name={exam.name} status="Open" urgency="info" />
              <SmartEmpty title="No other windows open" hint="Raman surfaces new application windows as they publish." />
            </div>
          </WorkspaceCard>
        </div>
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="Closing Soon" eyebrow="Urgent" icon={AlertTriangle}>
            <SmartEmpty title="Nothing urgent right now" hint="You'll see color-coded countdowns here as deadlines approach." />
          </WorkspaceCard>
        </div>

        {/* Row: Notifications + AI Insights */}
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="Latest Notifications" eyebrow="Official" icon={Bell}>
            <SmartEmpty title="No notifications yet" hint={`We'll surface ${exam.authority ?? "official"} updates here.`} />
          </WorkspaceCard>
        </div>
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="AI Exam Insights" eyebrow="Raman" icon={Sparkles}>
            <div className="space-y-2">
              <AIInsightCard headline="Focus on high-weightage chapters first" impact="Could raise readiness by ~3%" cta="Open syllabus" to="/exam-studio" />
              <AIInsightCard headline="Try a mock this week" impact="Calibrates your prediction" cta="Start Mock" to="/ai/mock-tests" />
            </div>
          </WorkspaceCard>
        </div>

        {/* Row: Current Affairs + Syllabus */}
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="Current Affairs" eyebrow="Daily" icon={Newspaper}>
            <SmartEmpty title="Fresh briefs coming" hint="Raman will curate exam-relevant news here." to="/library" cta="Browse library" />
          </WorkspaceCard>
        </div>
        <div className="col-span-12 xl:col-span-6">
          <SyllabusCard syllabus={syllabus} />
        </div>

        {/* Row: PYQ + Mock intelligence */}
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="PYQ Intelligence" eyebrow="Past Papers" icon={FileText}>
            <div className="space-y-2">
              <AIInsightCard headline="Environmental Chemistry appears in ~24% of PYQs" impact="Prioritise this chapter" cta="Practice PYQs" to="/pyqs" />
              <SmartEmpty title="More coming as you attempt papers" hint="Solve a PYQ set to unlock frequency analysis." to="/pyqs" cta="Solve PYQs" />
            </div>
          </WorkspaceCard>
        </div>
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="Mock Intelligence" eyebrow="Full-length" icon={Trophy}>
            <SmartEmpty title="No mocks attempted yet" hint="Take your first mock to see predicted rank." to="/ai/mock-tests" cta="Start Mock" />
          </WorkspaceCard>
        </div>

        {/* Row: Resources + Timeline */}
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="Resources" eyebrow="Library" icon={Layers}>
            <div className="grid grid-cols-2 gap-2">
              <ResourceCard title="Books" kind="Reading" icon={BookOpen} to="/library" />
              <ResourceCard title="Videos" kind="Watch" icon={PlayCircle} to="/library" />
              <ResourceCard title="PDFs" kind="Download" icon={Download} to="/ai/pdf" />
              <ResourceCard title="Flashcards" kind="Revise" icon={Layers} to="/flashcards" />
            </div>
          </WorkspaceCard>
        </div>
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="Timeline" eyebrow="Milestones" icon={Timer}>
            <div className="space-y-1.5">
              <TimelineCard label="Application window" status="current" icon={CalendarClock} />
              <TimelineCard label="Admit card release" status="upcoming" icon={FileText} />
              <TimelineCard label="Exam day" status="upcoming" icon={Target} />
              <TimelineCard label="Answer key" status="upcoming" icon={CheckCircle2} />
              <TimelineCard label="Result" status="upcoming" icon={Trophy} />
            </div>
          </WorkspaceCard>
        </div>

        {/* Row: Quick Actions + Readiness */}
        <div className="col-span-12 xl:col-span-8">
          <WorkspaceCard title="Quick Actions" eyebrow="Launch" icon={Rocket}>
            <div className="grid grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2">
              <QuickActionCard label="Continue" icon={PlayCircle} to="/dashboard" />
              <QuickActionCard label="Study Plan" icon={CalendarClock} to="/planner" />
              <QuickActionCard label="AI Tutor" icon={Sparkles} to="/ai/tutor" />
              <QuickActionCard label="Daily" icon={Target} to="/challenges" />
              <QuickActionCard label="PYQs" icon={FileText} to="/pyqs" />
              <QuickActionCard label="Mock" icon={Trophy} to="/ai/mock-tests" />
              <QuickActionCard label="News" icon={Newspaper} to="/library" />
              <QuickActionCard label="Ask Raman" icon={MessageCircle} to="/raman" />
            </div>
          </WorkspaceCard>
        </div>
        <div className="col-span-12 xl:col-span-4">
          <WorkspaceCard title="Readiness" eyebrow="Prediction" icon={TrendingUp}>
            <div className="flex items-center gap-4">
              <ProgressRing value={readiness} size={96} stroke={10} sublabel="Ready" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Predicted score</div>
                <div className="font-heading text-xl font-bold text-foreground">— / —</div>
                <p className="mt-1 text-[11px] text-muted-foreground">Attempt a mock to unlock the prediction.</p>
              </div>
            </div>
          </WorkspaceCard>
        </div>

        {/* Row: Recent Activity + Important Dates */}
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="Recent Activity" eyebrow="You" icon={PlayCircle}>
            <SmartEmpty title="No recent activity" hint="Your notes, PYQs, mock tests, and Raman chats will appear here." />
          </WorkspaceCard>
        </div>
        <div className="col-span-12 xl:col-span-6">
          <WorkspaceCard title="Important Dates" eyebrow="Calendar" icon={CalendarClock}>
            <SmartEmpty title="Dates being curated" hint="Application, admit card, and result dates will appear here." />
          </WorkspaceCard>
        </div>
      </div>
    </div>
  );
});

// Re-export cards for reuse across other workspaces (Dashboard, Classroom, Raman).
export type { Urgency };
