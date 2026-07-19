/**
 * Test Studio — premium exam builder.
 *
 * Three-column workspace:
 *   Left   · Live session preview (updates instantly)
 *   Center · Presets → sectioned configuration → advanced
 *   Right  · Raman coach recommendations
 *
 * Sticky footer summarises the session and hosts Create / Save Preset.
 * Runs the resulting session inside SessionShell.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Activity, BookOpen, Brain, ChevronDown, ChevronRight, Clock, Filter,
  Flame, GaugeCircle, Layers, Rocket, Save, Sparkles, Target, Timer,
  TrendingUp, Wand2, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { SessionShell } from "@/components/session/session-shell";
import type { SessionGoal } from "@/lib/session/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/study/test-studio")({
  head: () => ({
    meta: [
      { title: "Test Studio · Anusandhan" },
      {
        name: "description",
        content:
          "Design an adaptive exam session — pick concepts, difficulty and intent while Raman recommends the sharpest configuration for your next win.",
      },
    ],
  }),
  component: TestStudioPage,
});

// ─────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────

type Difficulty = "easy" | "medium" | "hard" | "mixed";
type Intent = "practice" | "revision" | "simulation" | "speed" | "mastery" | "accuracy";

interface QTypes { mcq: boolean; multi: boolean; short: boolean; numeric: boolean; assertion: boolean }

interface Config {
  // Exam setup
  count: number;
  difficulty: Difficulty;
  timerMin: number;
  negativeMarking: boolean;
  negativeRatio: number; // 0.25 = -1/4
  reviewMode: boolean;

  // Intelligence
  adaptive: boolean;
  weakPriority: number;      // 0..100
  pyqPriority: number;       // 0..100
  examOnly: boolean;
  confidenceTarget: number;  // 0..100
  conceptWeighting: "even" | "high-yield" | "weak-first" | "recent";

  // Coverage
  subjects: string[];
  topics: string;
  concepts: string;
  types: QTypes;
  tagFilters: string;

  // Goal
  intent: Intent;
  goal: SessionGoal;

  // Meta
  exam: string;
}

const DEFAULT: Config = {
  count: 20,
  difficulty: "mixed",
  timerMin: 30,
  negativeMarking: true,
  negativeRatio: 0.25,
  reviewMode: true,

  adaptive: true,
  weakPriority: 60,
  pyqPriority: 40,
  examOnly: false,
  confidenceTarget: 70,
  conceptWeighting: "high-yield",

  subjects: ["Physics"],
  topics: "",
  concepts: "",
  types: { mcq: true, multi: false, short: false, numeric: true, assertion: false },
  tagFilters: "",

  intent: "practice",
  goal: "practice",

  exam: "UPSC CSE",
};

// ─────────────────────────────────────────────────────────────────────────
// Static reference data
// ─────────────────────────────────────────────────────────────────────────

const SUBJECTS = ["Physics", "Chemistry", "Biology", "Maths", "History", "Polity", "Economy", "Geography"];

const PRESETS: Array<{
  id: string; name: string; tag: string; icon: React.ComponentType<{ className?: string }>;
  accent: string; patch: Partial<Config>;
}> = [
  { id: "quick",     name: "Quick Practice",     tag: "10 Q · 12 m",  icon: Zap,        accent: "sky",     patch: { count: 10, timerMin: 12, difficulty: "mixed", adaptive: true,  intent: "practice",  goal: "practice"     } },
  { id: "weak",      name: "Weak Areas",         tag: "Focus low mastery", icon: Target, accent: "rose",  patch: { count: 15, timerMin: 22, difficulty: "medium", adaptive: true, weakPriority: 90, intent: "mastery", goal: "fix-weak" } },
  { id: "adaptive",  name: "Adaptive Challenge", tag: "Difficulty scales", icon: Brain,  accent: "violet", patch: { count: 25, timerMin: 35, difficulty: "hard", adaptive: true, confidenceTarget: 80, intent: "mastery", goal: "practice" } },
  { id: "pyq",       name: "PYQ Only",           tag: "Past year set", icon: BookOpen,   accent: "amber",  patch: { count: 20, timerMin: 30, difficulty: "mixed", pyqPriority: 100, examOnly: true, intent: "simulation", goal: "exam-prep" } },
  { id: "full",      name: "Full Exam",          tag: "100 Q · 120 m", icon: Rocket,     accent: "emerald", patch: { count: 100, timerMin: 120, difficulty: "mixed", adaptive: false, negativeMarking: true, intent: "simulation", goal: "exam-prep" } },
  { id: "speed",     name: "Speed Test",         tag: "30 Q · 20 m",  icon: Timer,      accent: "sky",     patch: { count: 30, timerMin: 20, difficulty: "easy", adaptive: false, intent: "speed", goal: "quick-revise" } },
  { id: "sprint",    name: "Revision Sprint",    tag: "Short + review", icon: Flame,    accent: "amber",   patch: { count: 15, timerMin: 15, difficulty: "mixed", reviewMode: true, intent: "revision", goal: "quick-revise" } },
  { id: "raman",     name: "Raman Recommended",  tag: "Personalised",   icon: Sparkles, accent: "emerald", patch: { count: 22, timerMin: 28, difficulty: "medium", adaptive: true, weakPriority: 75, pyqPriority: 55, confidenceTarget: 78, intent: "mastery", goal: "practice" } },
];

const INTENT_META: Record<Intent, { label: string; icon: React.ComponentType<{ className?: string }>; hint: string }> = {
  practice:   { label: "Practice",         icon: Activity,     hint: "Balanced set for daily reps" },
  revision:   { label: "Revision",         icon: BookOpen,     hint: "Recap what you've already seen" },
  simulation: { label: "Exam Simulation",  icon: Rocket,       hint: "Full-length exam conditions" },
  speed:      { label: "Speed Test",       icon: Timer,        hint: "Tight timer, quick recall" },
  mastery:    { label: "Concept Mastery",  icon: Target,       hint: "Depth over breadth" },
  accuracy:   { label: "Accuracy Boost",   icon: GaugeCircle,  hint: "Fewer questions, careful review" },
};

// Accent palette (warm white base, no purple)
const ACCENT: Record<string, { chip: string; ring: string; bar: string; soft: string }> = {
  sky:     { chip: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",     ring: "ring-sky-200",     bar: "bg-sky-500",     soft: "from-sky-50/70 to-transparent" },
  rose:    { chip: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900", ring: "ring-rose-200",    bar: "bg-rose-500",    soft: "from-rose-50/70 to-transparent" },
  amber:   { chip: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900", ring: "ring-amber-200", bar: "bg-amber-500", soft: "from-amber-50/70 to-transparent" },
  emerald: { chip: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900", ring: "ring-emerald-200", bar: "bg-emerald-500", soft: "from-emerald-50/70 to-transparent" },
  violet:  { chip: "bg-slate-50 text-slate-800 border-slate-200 dark:bg-slate-900/40 dark:text-slate-200 dark:border-slate-800", ring: "ring-slate-200", bar: "bg-slate-700", soft: "from-slate-50/70 to-transparent" },
};

// ─────────────────────────────────────────────────────────────────────────
// Derived metrics from config
// ─────────────────────────────────────────────────────────────────────────

function derive(cfg: Config) {
  const perQ = cfg.timerMin > 0 ? Math.round((cfg.timerMin * 60) / cfg.count) : 0;
  const diffFactor = cfg.difficulty === "easy" ? 0.9 : cfg.difficulty === "hard" ? 0.65 : cfg.difficulty === "medium" ? 0.78 : 0.75;
  const adaptiveBoost = cfg.adaptive ? 0.05 : 0;
  const weakPenalty = (cfg.weakPriority / 100) * 0.06;
  const expectedAccuracy = Math.round(Math.max(35, Math.min(95, (diffFactor + adaptiveBoost - weakPenalty) * 100)));
  const percentile = Math.round(Math.max(40, Math.min(99, expectedAccuracy * 0.95 + (cfg.pyqPriority / 100) * 4 + (cfg.adaptive ? 3 : 0))));
  const conceptsCovered = Math.max(1, Math.round(cfg.count * (cfg.difficulty === "hard" ? 0.55 : 0.7)));
  const activeTypes = Object.values(cfg.types).filter(Boolean).length || 1;
  return { perQ, expectedAccuracy, percentile, conceptsCovered, activeTypes };
}

function ramanRecs(cfg: Config) {
  const list: Array<{ title: string; body: string; gain: string; patch: Partial<Config>; tone: keyof typeof ACCENT }> = [];
  if (cfg.weakPriority < 70) list.push({
    title: "Prioritise your weakest topic",
    body: "Last mock flagged Heat Transfer. Weighting it higher predicts a lift.",
    gain: "+4% accuracy",
    tone: "rose",
    patch: { weakPriority: 85, topics: cfg.topics || "Heat Transfer" },
  });
  if (!cfg.adaptive) list.push({
    title: "Turn on adaptive difficulty",
    body: "Your confidence is uneven — adaptive keeps you at the edge of ability.",
    gain: "+3% mastery",
    tone: "emerald",
    patch: { adaptive: true, confidenceTarget: 78 },
  });
  if (cfg.pyqPriority < 50) list.push({
    title: "Add more PYQs",
    body: "PYQ-heavy sets track closest to real exam percentile.",
    gain: "+2 percentile",
    tone: "amber",
    patch: { pyqPriority: 75 },
  });
  if (cfg.count > 40 && cfg.timerMin / cfg.count < 1.2) list.push({
    title: "Loosen the timer a touch",
    body: "You're pacing under 72s/Q on a long set — accuracy will drop.",
    gain: "Cleaner review",
    tone: "sky",
    patch: { timerMin: Math.round(cfg.count * 1.4) },
  });
  list.push({
    title: "Recommended difficulty: Medium",
    body: "Given today's readiness, Medium keeps you challenged without spiralling.",
    gain: "Steady flow",
    tone: "violet",
    patch: { difficulty: "medium" },
  });
  return list.slice(0, 4);
}

// ─────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────

function TestStudioPage() {
  const [cfg, setCfg] = useState<Config>(DEFAULT);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [advOpen, setAdvOpen] = useState(false);
  const metrics = useMemo(() => derive(cfg), [cfg]);
  const recs = useMemo(() => ramanRecs(cfg), [cfg]);

  const patch = (p: Partial<Config>) => setCfg((c) => ({ ...c, ...p }));
  const applyPreset = (id: string, p: Partial<Config>) => {
    setActivePreset(id);
    setCfg((c) => ({ ...c, ...p }));
    toast.success(`Loaded preset · ${PRESETS.find((x) => x.id === id)?.name}`);
  };

  if (running) {
    return (
      <div className="container max-w-4xl py-6">
        <SessionShell
          scope={{ kind: cfg.examOnly || cfg.intent === "simulation" ? "chapter" : "topic",
                   label: cfg.topics || cfg.concepts || `${cfg.subjects[0] ?? "Custom"} · ${cfg.count} Q` }}
          defaultGoal={cfg.goal}
          totalQuestions={cfg.count}
          renderLearn={(ctrl) => (
            <div className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
              {ctrl.state?.answers.length ?? 0} / {cfg.count} — hook your existing question runner here.
            </div>
          )}
        />
        <Button variant="ghost" className="mt-3" onClick={() => setRunning(false)}>← Back to builder</Button>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[color-mix(in_oklab,var(--background)_92%,#fdfaf3)] pb-40">
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-1 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              <Sparkles className="h-3.5 w-3.5" /> Exam Builder
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-[34px]">Test Studio</h1>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Compose a personalised exam session. Every switch updates the live preview and Raman's suggestions in real time.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => { setCfg(DEFAULT); setActivePreset(null); }}>
              Reset builder
            </Button>
          </div>
        </header>

        {/* Three-column workspace */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)_minmax(0,320px)]">
          {/* LEFT · Live preview */}
          <aside className="lg:sticky lg:top-4 lg:h-fit">
            <LivePreview cfg={cfg} metrics={metrics} />
          </aside>

          {/* CENTER · Presets + Sections + Advanced */}
          <main className="space-y-6">
            <SmartPresets active={activePreset} onPick={applyPreset} />

            <Section icon={Wand2} title="Exam Setup" hint="The bones of the session.">
              <ExamSetup cfg={cfg} patch={patch} metrics={metrics} />
            </Section>

            <Section icon={Brain} title="Intelligence" hint="How Raman shapes the questions.">
              <IntelligenceSection cfg={cfg} patch={patch} />
            </Section>

            <Section icon={Layers} title="Coverage" hint="What the session is drawn from.">
              <CoverageSection cfg={cfg} patch={patch} />
            </Section>

            <Section icon={Target} title="Goal" hint="Why you're sitting this session.">
              <GoalSection cfg={cfg} patch={patch} />
            </Section>

            {/* Advanced */}
            <Collapsible open={advOpen} onOpenChange={setAdvOpen}>
              <CollapsibleTrigger asChild>
                <button className="group flex w-full items-center justify-between rounded-2xl border bg-card px-5 py-4 text-left transition hover:bg-muted/40">
                  <div className="flex items-center gap-3">
                    <div className="grid h-9 w-9 place-items-center rounded-xl bg-muted">
                      <Filter className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">Advanced configuration</div>
                      <div className="text-xs text-muted-foreground">Negative marking ratio, review mode, tag filters, concept weighting.</div>
                    </div>
                  </div>
                  <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", advOpen && "rotate-180")} />
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-3 animate-fade-in">
                <div className="rounded-2xl border bg-card p-5">
                  <AdvancedSection cfg={cfg} patch={patch} />
                </div>
              </CollapsibleContent>
            </Collapsible>
          </main>

          {/* RIGHT · Raman coach */}
          <aside className="lg:sticky lg:top-4 lg:h-fit">
            <RamanCoach recs={recs} apply={(p) => { patch(p); toast.success("Applied Raman's suggestion"); }} />
          </aside>
        </div>
      </div>

      {/* Sticky footer */}
      <StickyFooter
        cfg={cfg}
        metrics={metrics}
        onCreate={() => setRunning(true)}
        onSave={() => toast.success("Preset saved to your library")}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Left · Live preview
// ─────────────────────────────────────────────────────────────────────────

function LivePreview({ cfg, metrics }: { cfg: Config; metrics: ReturnType<typeof derive> }) {
  return (
    <div className="overflow-hidden rounded-3xl border bg-card shadow-[0_1px_0_rgba(0,0,0,0.03),0_18px_40px_-24px_rgba(15,23,42,0.15)]">
      <div className="relative bg-gradient-to-b from-amber-50/70 via-card to-card px-5 pb-5 pt-5 dark:from-amber-950/20">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Live
          </span>
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Session preview</span>
        </div>
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{cfg.exam}</div>
        <div className="mt-1 text-2xl font-semibold tracking-tight">{PRESETS.find(p => p.patch.count === cfg.count && p.patch.timerMin === cfg.timerMin)?.name ?? "Custom session"}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{cfg.subjects.join(" · ") || "All subjects"}</div>

        {/* Big stat pair */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <BigStat label="Questions" value={String(cfg.count)} sub={`${metrics.activeTypes} type${metrics.activeTypes > 1 ? "s" : ""}`} />
          <BigStat label="Duration" value={`${cfg.timerMin}m`} sub={`${metrics.perQ}s / Q`} />
        </div>
      </div>

      <div className="space-y-2.5 border-t px-5 py-4">
        <PreviewRow icon={Activity}  label="Difficulty"       value={<Pill accent={cfg.difficulty === "hard" ? "rose" : cfg.difficulty === "easy" ? "sky" : "amber"}>{cap(cfg.difficulty)}</Pill>} />
        <PreviewRow icon={Timer}     label="Timer"            value={<Pill accent="sky">{cfg.timerMin > 0 ? `${cfg.timerMin} min` : "Untimed"}</Pill>} />
        <PreviewRow icon={Clock}     label="Est. duration"    value={<span className="text-sm font-medium">{cfg.timerMin} min</span>} />
        <PreviewRow icon={TrendingUp} label="Expected accuracy" value={
          <span className="inline-flex items-center gap-2">
            <span className="text-sm font-semibold tabular-nums">{metrics.expectedAccuracy}%</span>
            <MiniBar pct={metrics.expectedAccuracy} tone="emerald" />
          </span>
        } />
        <PreviewRow icon={GaugeCircle} label="Est. percentile" value={
          <span className="inline-flex items-center gap-2">
            <span className="text-sm font-semibold tabular-nums">{metrics.percentile}</span>
            <MiniBar pct={metrics.percentile} tone="amber" />
          </span>
        } />
        <PreviewRow icon={Layers}    label="Coverage"         value={<span className="text-sm font-medium">{metrics.conceptsCovered} concepts</span>} />
        <PreviewRow icon={Target}    label="Negative marking" value={<Pill accent={cfg.negativeMarking ? "rose" : "sky"}>{cfg.negativeMarking ? `−${cfg.negativeRatio.toFixed(2)}` : "Off"}</Pill>} />
        <PreviewRow icon={Brain}     label="Adaptive"         value={<Pill accent={cfg.adaptive ? "emerald" : "sky"}>{cfg.adaptive ? "Enabled" : "Off"}</Pill>} />
      </div>

      <div className="border-t bg-muted/30 px-5 py-3 text-[11px] text-muted-foreground">
        Preview refreshes as you edit — nothing is saved until you press <span className="font-medium text-foreground">Create session</span>.
      </div>
    </div>
  );
}

function BigStat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border bg-card/80 p-3">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </div>
  );
}

function PreviewRow({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
      <div className="shrink-0">{value}</div>
    </div>
  );
}

function Pill({ children, accent }: { children: React.ReactNode; accent: keyof typeof ACCENT }) {
  return <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium", ACCENT[accent].chip)}>{children}</span>;
}

function MiniBar({ pct, tone }: { pct: number; tone: keyof typeof ACCENT }) {
  return (
    <span className="relative inline-block h-1.5 w-16 overflow-hidden rounded-full bg-muted">
      <span className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-500", ACCENT[tone].bar)} style={{ width: `${pct}%` }} />
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Center · Presets
// ─────────────────────────────────────────────────────────────────────────

function SmartPresets({ active, onPick }: { active: string | null; onPick: (id: string, p: Partial<Config>) => void }) {
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold tracking-tight">Smart presets</h2>
        <span className="text-xs text-muted-foreground">One tap configures everything</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {PRESETS.map((p) => {
          const Icon = p.icon;
          const a = ACCENT[p.accent] ?? ACCENT.sky;
          const isActive = active === p.id;
          return (
            <button
              key={p.id}
              onClick={() => onPick(p.id, p.patch)}
              className={cn(
                "group relative overflow-hidden rounded-2xl border bg-card p-3.5 text-left transition-all duration-200",
                "hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-18px_rgba(15,23,42,0.25)]",
                isActive ? cn("ring-2 ring-offset-2 ring-offset-background", a.ring) : "hover:border-foreground/20",
              )}
            >
              <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br opacity-70", a.soft)} />
              <div className="relative">
                <div className={cn("mb-3 grid h-9 w-9 place-items-center rounded-xl border", a.chip)}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="text-sm font-semibold leading-tight">{p.name}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">{p.tag}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Center · Sections
// ─────────────────────────────────────────────────────────────────────────

function Section({
  icon: Icon, title, hint, children,
}: { icon: React.ComponentType<{ className?: string }>; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card">
      <header className="flex items-center justify-between border-b bg-muted/30 px-5 py-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-xl bg-background shadow-sm">
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight">{title}</div>
            {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
          </div>
        </div>
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[12px] font-medium">{label}</div>
        {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function ChipRow<T extends string>({ options, value, onChange, accent = "amber" }:
  { options: Array<{ id: T; label: string; sub?: string }>; value: T; onChange: (v: T) => void; accent?: keyof typeof ACCENT }) {
  const a = ACCENT[accent];
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button key={o.id} onClick={() => onChange(o.id)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
              active ? cn(a.chip, "shadow-sm") : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-foreground/25",
            )}>
            {o.label}{o.sub && <span className="ml-1 opacity-60">· {o.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}

function ExamSetup({ cfg, patch, metrics }: { cfg: Config; patch: (p: Partial<Config>) => void; metrics: ReturnType<typeof derive> }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Question count" hint={`${metrics.perQ}s per question`}>
        <div className="flex items-center gap-3">
          <Slider min={5} max={100} step={5} value={[cfg.count]} onValueChange={([v]) => patch({ count: v })} className="flex-1" />
          <Input type="number" value={cfg.count} onChange={(e) => patch({ count: Math.max(5, Math.min(100, +e.target.value || 20)) })} className="w-20 text-right tabular-nums" />
        </div>
      </Field>

      <Field label="Difficulty">
        <ChipRow<Difficulty>
          value={cfg.difficulty}
          onChange={(v) => patch({ difficulty: v })}
          options={[
            { id: "easy", label: "Easy" },
            { id: "medium", label: "Medium" },
            { id: "hard", label: "Hard" },
            { id: "mixed", label: "Mixed" },
          ]}
        />
      </Field>

      <Field label="Timer" hint={cfg.timerMin === 0 ? "Untimed" : `${cfg.timerMin} min`}>
        <div className="flex items-center gap-3">
          <Slider min={0} max={180} step={5} value={[cfg.timerMin]} onValueChange={([v]) => patch({ timerMin: v })} className="flex-1" />
          <Input type="number" value={cfg.timerMin} onChange={(e) => patch({ timerMin: Math.max(0, Math.min(180, +e.target.value || 0)) })} className="w-20 text-right tabular-nums" />
        </div>
      </Field>

      <Field label="Negative marking" hint={cfg.negativeMarking ? `−${cfg.negativeRatio.toFixed(2)} per wrong` : "Off"}>
        <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3 py-2">
          <div className="text-xs text-muted-foreground">Match exam scoring</div>
          <Switch checked={cfg.negativeMarking} onCheckedChange={(v) => patch({ negativeMarking: v })} />
        </div>
      </Field>

      <Field label="Review mode" hint="Explanations after each question">
        <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3 py-2">
          <div className="text-xs text-muted-foreground">Learn as you go</div>
          <Switch checked={cfg.reviewMode} onCheckedChange={(v) => patch({ reviewMode: v })} />
        </div>
      </Field>
    </div>
  );
}

function IntelligenceSection({ cfg, patch }: { cfg: Config; patch: (p: Partial<Config>) => void }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <ToggleTile
        label="Adaptive"
        hint="Difficulty tunes to your live accuracy"
        value={cfg.adaptive}
        onChange={(v) => patch({ adaptive: v })}
        icon={Brain}
      />
      <ToggleTile
        label="Exam-level only"
        hint="Match the actual paper difficulty"
        value={cfg.examOnly}
        onChange={(v) => patch({ examOnly: v })}
        icon={Rocket}
      />

      <Field label="Weak area priority" hint={`${cfg.weakPriority}%`}>
        <Slider min={0} max={100} step={5} value={[cfg.weakPriority]} onValueChange={([v]) => patch({ weakPriority: v })} />
      </Field>
      <Field label="PYQ priority" hint={`${cfg.pyqPriority}%`}>
        <Slider min={0} max={100} step={5} value={[cfg.pyqPriority]} onValueChange={([v]) => patch({ pyqPriority: v })} />
      </Field>

      <Field label="Confidence target" hint={`${cfg.confidenceTarget}% accuracy zone`}>
        <Slider min={40} max={95} step={5} value={[cfg.confidenceTarget]} onValueChange={([v]) => patch({ confidenceTarget: v })} />
      </Field>
      <Field label="Concept weighting">
        <ChipRow
          value={cfg.conceptWeighting}
          onChange={(v) => patch({ conceptWeighting: v })}
          options={[
            { id: "even", label: "Even" },
            { id: "high-yield", label: "High-yield" },
            { id: "weak-first", label: "Weak first" },
            { id: "recent", label: "Recently seen" },
          ]}
        />
      </Field>
    </div>
  );
}

function ToggleTile({ label, hint, value, onChange, icon: Icon }:
  { label: string; hint: string; value: boolean; onChange: (v: boolean) => void; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={cn(
        "group flex items-start justify-between gap-3 rounded-xl border bg-background p-3.5 text-left transition-all",
        value ? "border-emerald-300 bg-emerald-50/50 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/20" : "hover:border-foreground/25",
      )}
    >
      <div className="flex items-start gap-2.5">
        <div className={cn("grid h-8 w-8 place-items-center rounded-lg border", value ? "border-emerald-300 bg-emerald-100 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-border bg-muted")}>
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-medium leading-tight">{label}</div>
          <div className="text-[11px] text-muted-foreground">{hint}</div>
        </div>
      </div>
      <Switch checked={value} onCheckedChange={onChange} onClick={(e) => e.stopPropagation()} />
    </button>
  );
}

function CoverageSection({ cfg, patch }: { cfg: Config; patch: (p: Partial<Config>) => void }) {
  const toggleSubject = (s: string) => {
    const next = cfg.subjects.includes(s) ? cfg.subjects.filter((x) => x !== s) : [...cfg.subjects, s];
    patch({ subjects: next });
  };
  const typeKeys = Object.keys(cfg.types) as Array<keyof QTypes>;
  return (
    <div className="space-y-5">
      <Field label="Subjects" hint={`${cfg.subjects.length} selected`}>
        <div className="flex flex-wrap gap-2">
          {SUBJECTS.map((s) => {
            const active = cfg.subjects.includes(s);
            return (
              <button key={s} onClick={() => toggleSubject(s)}
                className={cn("rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                  active ? ACCENT.amber.chip : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-foreground/25")}>
                {s}
              </button>
            );
          })}
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Topics" hint="Comma separated"><Input value={cfg.topics} onChange={(e) => patch({ topics: e.target.value })} placeholder="Heat Transfer, Kinematics" /></Field>
        <Field label="Concepts" hint="Optional"><Input value={cfg.concepts} onChange={(e) => patch({ concepts: e.target.value })} placeholder="Nernst equation, Fermat's principle" /></Field>
      </div>

      <Field label="Question types" hint={`${Object.values(cfg.types).filter(Boolean).length} active`}>
        <div className="flex flex-wrap gap-2">
          {typeKeys.map((k) => {
            const active = cfg.types[k];
            return (
              <button key={k} onClick={() => patch({ types: { ...cfg.types, [k]: !active } })}
                className={cn("rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                  active ? ACCENT.sky.chip : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-foreground/25")}>
                {labelType(k)}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Tag filters" hint="Optional"><Input value={cfg.tagFilters} onChange={(e) => patch({ tagFilters: e.target.value })} placeholder="pyq-2023, formula-based, high-weightage" /></Field>
    </div>
  );
}

function GoalSection({ cfg, patch }: { cfg: Config; patch: (p: Partial<Config>) => void }) {
  const goalMap: Record<Intent, SessionGoal> = {
    practice: "practice", revision: "quick-revise", simulation: "exam-prep",
    speed: "quick-revise", mastery: "fix-weak", accuracy: "confidence",
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {(Object.keys(INTENT_META) as Intent[]).map((k) => {
        const meta = INTENT_META[k];
        const Icon = meta.icon;
        const active = cfg.intent === k;
        return (
          <button key={k} onClick={() => patch({ intent: k, goal: goalMap[k] })}
            className={cn(
              "group flex items-start gap-3 rounded-xl border bg-background p-3.5 text-left transition-all",
              active ? "border-amber-300 bg-amber-50/60 shadow-sm dark:border-amber-900 dark:bg-amber-950/20" : "hover:border-foreground/25",
            )}>
            <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg border",
              active ? "border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300" : "border-border bg-muted")}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium leading-tight">{meta.label}</div>
              <div className="text-[11px] text-muted-foreground">{meta.hint}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function AdvancedSection({ cfg, patch }: { cfg: Config; patch: (p: Partial<Config>) => void }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Negative marking ratio" hint={`−${cfg.negativeRatio.toFixed(2)} per wrong`}>
        <ChipRow
          value={String(cfg.negativeRatio)}
          onChange={(v) => patch({ negativeRatio: Number(v) })}
          options={[
            { id: "0", label: "0" },
            { id: "0.25", label: "−¼" },
            { id: "0.33", label: "−⅓" },
            { id: "0.5", label: "−½" },
            { id: "1", label: "−1" },
          ]}
        />
      </Field>
      <Field label="Exam profile"><Input value={cfg.exam} onChange={(e) => patch({ exam: e.target.value })} placeholder="UPSC CSE, GATE ME, NEET…" /></Field>
      <Field label="Tag include">
        <Input value={cfg.tagFilters} onChange={(e) => patch({ tagFilters: e.target.value })} placeholder="pyq-2023, formula-based" />
      </Field>
      <Field label="Notes"><Input placeholder="Private note about this preset" /></Field>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Right · Raman coach
// ─────────────────────────────────────────────────────────────────────────

function RamanCoach({ recs, apply }: { recs: ReturnType<typeof ramanRecs>; apply: (p: Partial<Config>) => void }) {
  return (
    <div className="overflow-hidden rounded-3xl border bg-card">
      <div className="flex items-center justify-between border-b bg-gradient-to-b from-emerald-50/50 to-transparent px-5 py-4 dark:from-emerald-950/20">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight">Raman Coach</div>
            <div className="text-[11px] text-muted-foreground">Live recommendations from your data</div>
          </div>
        </div>
        <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">Beta</Badge>
      </div>
      <ul className="divide-y">
        {recs.map((r, i) => {
          const a = ACCENT[r.tone];
          return (
            <li key={i} className="group px-5 py-4 transition hover:bg-muted/40">
              <div className="mb-1 flex items-center gap-2">
                <span className={cn("inline-flex h-1.5 w-1.5 rounded-full", a.bar)} />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Based on your last mock</span>
              </div>
              <div className="text-sm font-medium leading-tight">{r.title}</div>
              <p className="mt-1 text-xs text-muted-foreground">{r.body}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium", a.chip)}>
                  <TrendingUp className="h-3 w-3" /> {r.gain}
                </span>
                <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" onClick={() => apply(r.patch)}>
                  Apply <ChevronRight className="h-3 w-3" />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="border-t bg-muted/20 px-5 py-3 text-[11px] text-muted-foreground">
        Suggestions refresh as your configuration changes.
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Sticky footer
// ─────────────────────────────────────────────────────────────────────────

function StickyFooter({
  cfg, metrics, onCreate, onSave,
}: { cfg: Config; metrics: ReturnType<typeof derive>; onCreate: () => void; onSave: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/85 backdrop-blur-xl">
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
          <FooterStat label="Session"    value={<span className="text-sm font-semibold">Custom · {cfg.exam}</span>} />
          <FooterStat label="Questions"  value={<span className="text-sm font-semibold tabular-nums">{cfg.count}</span>} />
          <FooterStat label="Duration"   value={<span className="text-sm font-semibold tabular-nums">{cfg.timerMin} min</span>} />
          <FooterStat label="Difficulty" value={<Pill accent={cfg.difficulty === "hard" ? "rose" : cfg.difficulty === "easy" ? "sky" : "amber"}>{cap(cfg.difficulty)}</Pill>} />
          <FooterStat label="Adaptive"   value={<Pill accent={cfg.adaptive ? "emerald" : "sky"}>{cfg.adaptive ? "On" : "Off"}</Pill>} />
          <FooterStat label="Accuracy"   value={<span className="text-sm font-semibold tabular-nums">{metrics.expectedAccuracy}%</span>} />
          <FooterStat label="Percentile" value={<span className="text-sm font-semibold tabular-nums">{metrics.percentile}</span>} />
          <FooterStat label="Concepts"   value={<span className="text-sm font-semibold tabular-nums">{metrics.conceptsCovered}</span>} />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onSave} className="gap-1.5">
            <Save className="h-4 w-4" /> Save preset
          </Button>
          <Button size="lg" onClick={onCreate} className="h-11 gap-1.5 rounded-xl bg-gradient-to-b from-amber-500 to-amber-600 px-5 text-white shadow-[0_10px_25px_-12px_rgba(217,119,6,0.6)] hover:from-amber-500 hover:to-amber-700">
            <Rocket className="h-4 w-4" /> Create session
          </Button>
        </div>
      </div>
    </div>
  );
}

function FooterStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col leading-none">
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
      <span className="mt-1">{value}</span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// utils
// ─────────────────────────────────────────────────────────────────────────

function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }
function labelType(k: keyof QTypes) {
  return ({ mcq: "MCQ", multi: "Multi-select", short: "Short answer", numeric: "Numeric", assertion: "Assertion" } as const)[k];
}
