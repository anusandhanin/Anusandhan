// Slice 5 — Exam Detail Side Drawer.
//
// Right-side Sheet that replaces full-page navigation from the Exam Hub.
// Presentation-only: sources exam data from the static catalog and shows
// tabs (Overview → AI Strategy) with lazy content and a sticky header +
// quick-actions footer. Consumers wrap their tree in <ExamDrawerProvider>
// and call `useExamDrawer().open(examId)` from cards/notifications.

import {
  createContext,
  memo,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bookmark,
  Brain,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  GraduationCap,
  IndianRupee,
  LayoutList,
  ListChecks,
  MessageSquare,
  Newspaper,
  NotebookPen,
  Rocket,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { EXAMS, type ExamInfo } from "@/lib/exam-catalog";
import { useStudyContext } from "@/lib/study-context";
import {
  MetricCard,
  ProgressRing,
  AIInsightCard,
  CategoryChip,
  HeroCard,
} from "@/components/cards";

/* ─────────────────────────── context ─────────────────────────── */

type OpenOpts = { tab?: TabId };
interface DrawerCtx {
  open: (examId: string, opts?: OpenOpts) => void;
  close: () => void;
  currentExamId: string | null;
}
const Ctx = createContext<DrawerCtx | null>(null);

export function useExamDrawer(): DrawerCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useExamDrawer must be used inside <ExamDrawerProvider>");
  return v;
}

export function ExamDrawerProvider({ children }: { children: ReactNode }) {
  const [examId, setExamId] = useState<string | null>(null);
  // Remember last tab per exam so reopening feels instant.
  const lastTab = useRef<Map<string, TabId>>(new Map());
  const [tab, setTab] = useState<TabId>("overview");

  const open = useCallback((id: string, opts?: OpenOpts) => {
    const next = opts?.tab ?? lastTab.current.get(id) ?? "overview";
    setTab(next);
    setExamId(id);
  }, []);
  const close = useCallback(() => setExamId(null), []);
  const onTabChange = useCallback(
    (t: string) => {
      const next = t as TabId;
      setTab(next);
      if (examId) lastTab.current.set(examId, next);
    },
    [examId],
  );

  const value = useMemo<DrawerCtx>(() => ({ open, close, currentExamId: examId }), [
    open,
    close,
    examId,
  ]);

  const exam = examId ? EXAMS.find((e) => e.id === examId) ?? null : null;

  return (
    <Ctx.Provider value={value}>
      {children}
      <Sheet open={!!examId} onOpenChange={(o) => !o && close()}>
        <SheetContent
          side="right"
          className={cn(
            "flex w-full flex-col gap-0 overflow-hidden p-0",
            "sm:max-w-[560px] lg:max-w-[720px] xl:max-w-[820px]",
          )}
        >
          {exam ? (
            <ExamDrawerBody exam={exam} tab={tab} onTabChange={onTabChange} onClose={close} />
          ) : (
            <div className="p-6"><Skeleton className="h-16 w-full" /></div>
          )}
        </SheetContent>
      </Sheet>
    </Ctx.Provider>
  );
}

/* ─────────────────────────── tabs ─────────────────────────── */

const TABS = [
  { id: "overview",    label: "Overview",     icon: LayoutList },
  { id: "dates",       label: "Important Dates", icon: CalendarClock },
  { id: "eligibility", label: "Eligibility",  icon: ShieldCheck },
  { id: "vacancy",     label: "Vacancy",      icon: Users },
  { id: "selection",   label: "Selection",    icon: ListChecks },
  { id: "syllabus",    label: "Syllabus",     icon: BookOpen },
  { id: "pyqs",        label: "PYQs",         icon: FileText },
  { id: "cutoffs",     label: "Cutoffs",      icon: TrendingUp },
  { id: "resources",   label: "Resources",    icon: NotebookPen },
  { id: "current",     label: "Current Affairs", icon: Newspaper },
  { id: "ai",          label: "AI Strategy",  icon: Sparkles },
] as const;
type TabId = (typeof TABS)[number]["id"];

/* ─────────────────────────── body ─────────────────────────── */

const ExamDrawerBody = memo(function ExamDrawerBody({
  exam,
  tab,
  onTabChange,
  onClose,
}: {
  exam: ExamInfo;
  tab: TabId;
  onTabChange: (t: string) => void;
  onClose: () => void;
}) {
  // Cache which tabs have been rendered so far — mount-once, unmount-never.
  const [rendered, setRendered] = useState<Set<TabId>>(() => new Set([tab]));
  const handleChange = (t: string) => {
    setRendered((prev) => (prev.has(t as TabId) ? prev : new Set(prev).add(t as TabId)));
    onTabChange(t);
  };

  // Fabricate presentation-only intelligence signals.
  const readiness = useMemo(() => hash01(exam.id, 55, 90), [exam.id]);
  const competition = useMemo(() => hash01(exam.id + "c", 60, 98), [exam.id]);
  const difficulty = useMemo(() => hash01(exam.id + "d", 40, 90), [exam.id]);
  const daysLeft = useMemo(() => Math.floor(hash01(exam.id + "t", 3, 120)), [exam.id]);
  const isOpen = daysLeft <= 90;

  return (
    <>
      {/* Sticky header */}
      <div className="sticky top-0 z-10 border-b border-border/70 bg-background/95 backdrop-blur">
        <div className="flex items-start gap-3 px-5 pt-5">
          <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Target className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate font-heading text-lg font-bold tracking-tight">
              {exam.name}
            </SheetTitle>
            <SheetDescription className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
              <Building2 className="size-3" />
              <span className="truncate">{exam.authority}</span>
            </SheetDescription>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusBadge open={isOpen} />
              <PriorityBadge score={Math.round((readiness + competition) / 2)} />
              <Countdown days={daysLeft} />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <IconBtn title="Bookmark" icon={Bookmark} />
            <IconBtn title="Share" icon={Share2} />
          </div>
        </div>

        {/* Tab strip */}
        <Tabs value={tab} onValueChange={handleChange} className="mt-4">
          <div className="overflow-x-auto px-3 pb-1 scrollbar-none">
            <TabsList className="h-auto gap-1 bg-transparent p-0">
              {TABS.map((t) => (
                <TabsTrigger
                  key={t.id}
                  value={t.id}
                  className="h-8 gap-1.5 rounded-full px-3 text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                >
                  <t.icon className="size-3.5" />
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {/* Scrollable content */}
          <div className="max-h-[calc(100dvh-14rem)] overflow-y-auto px-5 py-4">
            {TABS.map((t) => (
              <TabsContent key={t.id} value={t.id} className="mt-0 focus-visible:outline-none">
                {rendered.has(t.id) ? (
                  <TabPanel
                    id={t.id}
                    exam={exam}
                    readiness={readiness}
                    competition={competition}
                    difficulty={difficulty}
                    daysLeft={daysLeft}
                  />
                ) : (
                  <TabSkeleton />
                )}
              </TabsContent>
            ))}
          </div>
        </Tabs>
      </div>

      {/* Sticky footer quick actions */}
      <QuickActionsFooter exam={exam} onClose={onClose} />
    </>
  );
});

/* ─────────────────────────── header primitives ─────────────────────────── */

function StatusBadge({ open }: { open: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-2 py-0 text-[10px] font-semibold uppercase tracking-wider",
        open
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600"
          : "border-muted-foreground/30 bg-muted/60 text-muted-foreground",
      )}
    >
      {open ? "Open" : "Upcoming"}
    </Badge>
  );
}

function PriorityBadge({ score }: { score: number }) {
  const tone =
    score >= 85
      ? "bg-red-500/10 text-red-600 border-red-500/30"
      : score >= 70
      ? "bg-amber-500/10 text-amber-600 border-amber-500/30"
      : "bg-sky-500/10 text-sky-600 border-sky-500/30";
  const label = score >= 85 ? "Critical" : score >= 70 ? "High" : "Medium";
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[10px] font-semibold uppercase tracking-wider", tone)}>
      <Sparkles className="mr-1 size-2.5" /> {label}
    </Badge>
  );
}

function Countdown({ days }: { days: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-card px-2 py-0.5 text-[10px] font-semibold text-foreground">
      <Timer className="size-3 text-brand" /> {days}d
    </span>
  );
}

function IconBtn({ title, icon: Icon }: { title: string; icon: typeof Bookmark }) {
  return (
    <Button variant="ghost" size="icon" aria-label={title} title={title} className="h-8 w-8 rounded-full">
      <Icon className="size-4" />
    </Button>
  );
}

/* ─────────────────────────── tab panels ─────────────────────────── */

interface PanelProps {
  id: TabId;
  exam: ExamInfo;
  readiness: number;
  competition: number;
  difficulty: number;
  daysLeft: number;
}

function TabPanel(p: PanelProps) {
  switch (p.id) {
    case "overview":    return <OverviewPanel {...p} />;
    case "dates":       return <DatesPanel exam={p.exam} />;
    case "eligibility": return <EligibilityPanel exam={p.exam} />;
    case "vacancy":     return <VacancyPanel exam={p.exam} />;
    case "selection":   return <SelectionPanel exam={p.exam} />;
    case "syllabus":    return <SyllabusPanel exam={p.exam} />;
    case "pyqs":        return <PYQsPanel exam={p.exam} />;
    case "cutoffs":     return <CutoffsPanel exam={p.exam} />;
    case "resources":   return <ResourcesPanel exam={p.exam} />;
    case "current":     return <CurrentAffairsPanel exam={p.exam} />;
    case "ai":          return <AIStrategyPanel {...p} />;
  }
}

function TabSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-20 rounded-2xl" />
      </div>
      <Skeleton className="h-40 w-full rounded-2xl" />
    </div>
  );
}

function OverviewPanel({ exam, readiness, competition, difficulty, daysLeft }: PanelProps) {
  return (
    <div className="space-y-4">
      <HeroCard
        eyebrow="Snapshot"
        title={exam.tagline}
        description={`${exam.fullName} · ${exam.authority}`}
        tone="brand"
        media={<ProgressRing value={readiness} size={96} stroke={9} sublabel="Ready" />}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard label="AI Readiness" value={readiness} suffix="%" icon={Brain} tint="brand" />
        <MetricCard label="Competition" value={competition} suffix="%" icon={Users} tint="flame" />
        <MetricCard label="Difficulty" value={difficulty} suffix="%" icon={TrendingUp} tint="violet" />
        <MetricCard label="Prep time" value={Math.max(1, Math.round((100 - readiness) / 8))} suffix="wks" icon={Clock} tint="sky" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Fact icon={Calendar} label="Frequency" value={exam.frequency} />
        <Fact icon={IndianRupee} label="Application fee" value={exam.applicationFee} />
        <Fact icon={GraduationCap} label="Eligibility" value={exam.eligibility} />
        <Fact icon={ClipboardList} label="Pattern" value={exam.pattern} />
      </div>
      <MiniTimeline daysLeft={daysLeft} />
    </div>
  );
}

function DatesPanel({ exam }: { exam: ExamInfo }) {
  const milestones = [
    { label: "Notification released",  status: "done" as const, when: "2 weeks ago" },
    { label: "Application opens",      status: "done" as const, when: "10 days ago" },
    { label: "Application closes",     status: "upcoming" as const, when: "in 6 days" },
    { label: "Correction window",      status: "upcoming" as const, when: "in 10 days" },
    { label: "Admit card release",     status: "upcoming" as const, when: "in 3 weeks" },
    { label: "Exam date",              status: "upcoming" as const, when: "in 6 weeks" },
    { label: "Answer key",             status: "upcoming" as const, when: "in 7 weeks" },
    { label: "Result declaration",     status: "upcoming" as const, when: "in 12 weeks" },
    { label: "Document verification",  status: "upcoming" as const, when: "in 16 weeks" },
  ];
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{exam.importantDates}</p>
      <ol className="relative ml-2 border-l border-border/70">
        {milestones.map((m) => (
          <li key={m.label} className="relative pl-4 py-2">
            <span
              className={cn(
                "absolute -left-[5px] top-3 size-2.5 rounded-full",
                m.status === "done" ? "bg-emerald-500" : "bg-amber-500",
              )}
            />
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium">{m.label}</div>
              <div className="text-[11px] text-muted-foreground">{m.when}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function EligibilityPanel({ exam }: { exam: ExamInfo }) {
  return (
    <div className="space-y-3">
      <AIInsightCard
        title="You likely meet the core criteria"
        reason="Based on your saved profile, age and qualification match. Confirm document requirements before applying."
        confidence={82}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Fact icon={Users} label="Qualification" value={exam.eligibility} />
        <Fact icon={ShieldCheck} label="Age" value={exam.ageLimit} />
        <Fact icon={ListChecks} label="Attempts" value="As per category norms" />
        <Fact icon={GraduationCap} label="Nationality" value="Indian citizen" />
        <Fact icon={Sparkles} label="Relaxation" value="SC/ST/OBC/PwBD as per rules" />
        <Fact icon={ClipboardList} label="Medical" value="Standard fitness for services (if applicable)" />
      </div>
    </div>
  );
}

function VacancyPanel({ exam }: { exam: ExamInfo }) {
  const total = 1000 + Math.floor(hash01(exam.id + "v", 100, 9000));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard label="Total vacancies" value={total} icon={Users} tint="brand" />
        <MetricCard label="Last cycle" value={Math.round(total * 0.85)} icon={TrendingUp} tint="green" />
        <MetricCard label="Reserved" value={Math.round(total * 0.5)} icon={ShieldCheck} tint="violet" />
        <MetricCard label="Categories" value={5} icon={Building2} tint="sky" />
      </div>
      <p className="text-xs text-muted-foreground">
        Category-wise breakup and post-wise distribution will appear here once the official notification is parsed.
      </p>
    </div>
  );
}

function SelectionPanel({ exam }: { exam: ExamInfo }) {
  return (
    <div className="space-y-3">
      <Fact icon={ListChecks} label="Selection process" value={exam.selection} />
      <Fact icon={ClipboardList} label="Exam pattern" value={exam.pattern} />
    </div>
  );
}

function SyllabusPanel({ exam }: { exam: ExamInfo }) {
  return (
    <div className="space-y-2">
      {exam.syllabusOutline.map((s, i) => {
        const pct = Math.round(hash01(exam.id + i, 15, 85));
        return (
          <details key={s} className="group rounded-2xl border border-border/70 bg-card p-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{s}</div>
                <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <Clock className="size-3" /> ~{2 + (i % 4)}h
              </div>
            </summary>
            <div className="mt-3 flex flex-wrap gap-2">
              <ChipLink icon={NotebookPen}>Notes</ChipLink>
              <ChipLink icon={ClipboardList}>Quiz</ChipLink>
              <ChipLink icon={Sparkles}>Flashcards</ChipLink>
            </div>
          </details>
        );
      })}
    </div>
  );
}

function PYQsPanel({ exam }: { exam: ExamInfo }) {
  const years = [2024, 2023, 2022, 2021, 2020];
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {years.map((y) => (
        <div key={y} className="flex items-center justify-between rounded-2xl border border-border/70 bg-card p-3">
          <div>
            <div className="text-sm font-semibold">{exam.name} · {y}</div>
            <div className="text-[11px] text-muted-foreground">Full paper · solutions available</div>
          </div>
          <Button size="sm" variant="outline" className="h-8 rounded-full">Practice</Button>
        </div>
      ))}
    </div>
  );
}

function CutoffsPanel({ exam }: { exam: ExamInfo }) {
  const years = [2020, 2021, 2022, 2023, 2024];
  const values = years.map((y) => 40 + Math.floor(hash01(exam.id + y, 5, 45)));
  const max = Math.max(...values);
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-border/70 bg-card p-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cutoff trend</div>
        <div className="mt-3 flex h-32 items-end gap-3">
          {values.map((v, i) => (
            <div key={years[i]} className="flex flex-1 flex-col items-center gap-1">
              <div className="w-full rounded-t bg-primary/80" style={{ height: `${(v / max) * 100}%` }} />
              <div className="text-[10px] text-muted-foreground">{years[i]}</div>
              <div className="text-[10px] font-semibold">{v}</div>
            </div>
          ))}
        </div>
      </div>
      <AIInsightCard
        title="Cutoffs trending upward"
        reason="Median cutoff has risen ~6% over the last 3 cycles. Aim for a buffer above the 3-year mean."
        confidence={78}
      />
    </div>
  );
}

function ResourcesPanel({ exam }: { exam: ExamInfo }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {["Recommended books", "Official notification", "Toppers' notes", "YouTube playlists"].map((r) => (
        <div key={r} className="flex items-center justify-between rounded-2xl border border-border/70 bg-card p-3">
          <div className="text-sm font-medium">{r}</div>
          <Button size="sm" variant="ghost" className="h-8 rounded-full">
            Open <ArrowRight className="ml-1 size-3.5" />
          </Button>
        </div>
      ))}
      <p className="col-span-full text-[11px] text-muted-foreground">Curated for {exam.name}.</p>
    </div>
  );
}

function CurrentAffairsPanel({ exam }: { exam: ExamInfo }) {
  return (
    <div className="space-y-2">
      {[
        "Union Budget highlights — key schemes for the year",
        "Latest appointments & awards relevant to " + exam.name,
        "Monthly compilation: Polity + International relations",
      ].map((t) => (
        <div key={t} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-3">
          <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Newspaper className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{t}</div>
            <div className="text-[11px] text-muted-foreground">Updated recently</div>
          </div>
          <Button size="sm" variant="ghost" className="h-8 rounded-full">Read</Button>
        </div>
      ))}
    </div>
  );
}

function AIStrategyPanel({ exam, readiness }: PanelProps) {
  return (
    <div className="space-y-3">
      <div className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-accent/30 p-4">
        <CategoryChip tone="violet" icon={Sparkles}>Raman's plan for {exam.name}</CategoryChip>
        <p className="mt-2 text-sm">
          You're <b>{readiness}%</b> ready. Prioritise weak areas below and log 3 focused hours daily to hit peak
          form before the exam window.
        </p>
        <Button size="sm" className="mt-3 rounded-full">
          <Rocket className="mr-1 size-3.5" /> Generate Study Plan
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SmallCard icon={Target} title="Weakest subjects">General Studies · Quant DI</SmallCard>
        <SmallCard icon={ListChecks} title="Recommended order">Static GK → Reasoning → Quant → CA</SmallCard>
        <SmallCard icon={Clock} title="Daily hours">3h focused + 30m revision</SmallCard>
        <SmallCard icon={Sparkles} title="High-weightage">Polity · History · Environment</SmallCard>
        <SmallCard icon={Newspaper} title="Current affairs focus">Last 6 months, Union Budget</SmallCard>
        <SmallCard icon={Zap} title="Risk areas">Speed in comprehension, essay pacing</SmallCard>
      </div>
    </div>
  );
}

/* ─────────────────────────── footer ─────────────────────────── */

function QuickActionsFooter({ exam, onClose }: { exam: ExamInfo; onClose: () => void }) {
  const { focus } = useStudyContext();
  const launch = (to: string) => () => {
    // Preload shared learning context so the target tool inherits the exam.
    focus({
      examId: exam.id,
      examName: exam.name,
      subject: exam.syllabusOutline[0]?.split(":")[0] ?? null ?? undefined,
    });
    onClose();
  };
  return (
    <div className="sticky bottom-0 border-t border-border/70 bg-background/95 px-3 py-2 backdrop-blur">
      <div className="flex flex-wrap items-center gap-1.5">
        <Link to="/classroom" onClick={launch("/classroom")}>
          <Button size="sm" className="h-9 rounded-full">
            <Rocket className="mr-1 size-3.5" /> Start Preparing
          </Button>
        </Link>
        <Link to="/notes" onClick={launch("/notes")}>
          <Button size="sm" variant="outline" className="h-9 rounded-full">
            <NotebookPen className="mr-1 size-3.5" /> Notes
          </Button>
        </Link>
        <Link to="/ai/quiz-generator" onClick={launch("/ai/quiz-generator")}>
          <Button size="sm" variant="outline" className="h-9 rounded-full">
            <ClipboardList className="mr-1 size-3.5" /> Quiz
          </Button>
        </Link>
        <Link to="/ai/smart-flashcards" onClick={launch("/ai/smart-flashcards")}>
          <Button size="sm" variant="outline" className="h-9 rounded-full">
            <Sparkles className="mr-1 size-3.5" /> Flashcards
          </Button>
        </Link>
        <Link to="/raman" onClick={launch("/raman")}>
          <Button size="sm" variant="outline" className="h-9 rounded-full">
            <MessageSquare className="mr-1 size-3.5" /> Ask Raman
          </Button>
        </Link>
        <span className="ml-auto text-[10px] text-muted-foreground">{exam.name}</span>
      </div>
    </div>
  );
}

/* ─────────────────────────── primitives ─────────────────────────── */

function Fact({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card p-3">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3" /> {label}
      </div>
      <div className="mt-1.5 text-sm leading-snug">{value}</div>
    </div>
  );
}

function SmallCard({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Users;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card p-3">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3 text-primary" /> {title}
      </div>
      <div className="mt-1 text-sm">{children}</div>
    </div>
  );
}

function ChipLink({ icon: Icon, children }: { icon: typeof Users; children: ReactNode }) {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/40 px-2.5 py-1 text-[11px] font-semibold text-foreground hover:border-primary/40 hover:text-primary"
    >
      <Icon className="size-3" /> {children}
    </button>
  );
}

function MiniTimeline({ daysLeft }: { daysLeft: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-3 text-xs">
      <CheckCircle2 className="size-4 text-emerald-500" />
      <span className="font-semibold">Application open</span>
      <span className="text-muted-foreground">·</span>
      <Timer className="size-4 text-amber-500" />
      <span className="font-semibold">Closes in {daysLeft}d</span>
      <span className="text-muted-foreground">·</span>
      <Bell className="size-4 text-primary" />
      <span className="font-semibold">Admit card next</span>
    </div>
  );
}

/* ─────────────────────────── util ─────────────────────────── */

function hash01(seed: string, min: number, max: number): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const n = ((h >>> 0) % 1000) / 1000;
  return Math.round(min + n * (max - min));
}
