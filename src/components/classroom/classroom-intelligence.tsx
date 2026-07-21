import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Flame,
  Lightbulb,
  Sparkles,
  Sun,
  Moon,
  Coffee,
} from "lucide-react";
import {
  STUDY_FEATURES,
  readStudyFeatureActivity,
  type StudyFeatureActivityMap,
  type StudyFeatureConfig,
  type StudyFeatureSlug,
} from "./study-feature-workspace";

/**
 * Classroom Intelligence Layer (V3).
 *
 * Additive UI: dynamic greeting, next-best-action recommendation,
 * lightweight learning timeline, and subtle celebration for milestones.
 * No routing / API / analytics changes — pure client presentation using
 * the existing local activity store.
 */

/* --------------------- helpers --------------------- */

type DayPart = "morning" | "afternoon" | "evening" | "night";

function dayPart(): DayPart {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 22) return "evening";
  return "night";
}

function dayPartCopy(dp: DayPart): { hi: string; Icon: typeof Sun } {
  switch (dp) {
    case "morning":   return { hi: "Good morning",    Icon: Sun };
    case "afternoon": return { hi: "Good afternoon",  Icon: Coffee };
    case "evening":   return { hi: "Good evening",    Icon: Sparkles };
    case "night":     return { hi: "Late-night study",Icon: Moon };
  }
}

function firstName(name?: string | null): string | null {
  if (!name) return null;
  const trimmed = name.trim().split(/\s+/)[0];
  return trimmed || null;
}

function lastUsedFeature(activity: StudyFeatureActivityMap): { slug: StudyFeatureSlug; f: StudyFeatureConfig; when: number } | null {
  let best: { slug: StudyFeatureSlug; f: StudyFeatureConfig; when: number } | null = null;
  for (const f of STUDY_FEATURES) {
    const a = activity[f.slug];
    if (!a?.lastOpenedAt) continue;
    if (!best || a.lastOpenedAt > best.when) {
      best = { slug: f.slug, f, when: a.lastOpenedAt };
    }
  }
  return best;
}

function totalVisits(activity: StudyFeatureActivityMap): number {
  return Object.values(activity).reduce((s, a) => s + (a?.visits ?? 0), 0);
}

/* --------------------- Dynamic Greeting --------------------- */

export function DynamicGreeting({ name }: { name?: string | null }) {
  const [activity, setActivity] = useState<StudyFeatureActivityMap>({});
  const [now, setNow] = useState<DayPart>("morning");

  useEffect(() => {
    setActivity(readStudyFeatureActivity());
    setNow(dayPart());
  }, []);

  const last = useMemo(() => lastUsedFeature(activity), [activity]);
  const visits = totalVisits(activity);
  const { hi, Icon } = dayPartCopy(now);
  const who = firstName(name);

  const line = useMemo(() => {
    if (visits === 0) return "Ready to set up your study desk? Pick any workspace to begin.";
    if (last) {
      const hoursAgo = Math.round((Date.now() - last.when) / 3_600_000);
      if (hoursAgo < 6) return `You left ${last.f.shortLabel} halfway through — pick up where you stopped.`;
      if (now === "morning") return `Great start — a short ${last.f.shortLabel} session sets the tone for today.`;
      if (now === "evening") return `Wind down with a calm revision — your ${last.f.shortLabel} is waiting.`;
      return `Continue with ${last.f.shortLabel} to keep momentum going.`;
    }
    return "Today is a great day to build a small learning streak.";
  }, [last, visits, now]);

  return (
    <div className="greeting-card relative overflow-hidden rounded-3xl border border-border/60 bg-card p-5 sm:p-6">
      <div aria-hidden className="greeting-orb" />
      <div className="relative flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Icon className="size-5" aria-hidden />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {hi}{who ? `, ${who}` : ""}
          </div>
          <p className="mt-1 font-heading text-lg font-black leading-snug sm:text-xl">{line}</p>
        </div>
      </div>

      <style>{`
        .greeting-card { background:
          radial-gradient(600px 200px at 100% 0%, color-mix(in oklab, var(--brand) 8%, transparent), transparent 60%),
          var(--card);
        }
        .greeting-orb {
          position: absolute; right: -60px; top: -60px; width: 180px; height: 180px;
          border-radius: 999px; filter: blur(40px); opacity: 0.55; pointer-events: none;
          background: color-mix(in oklab, var(--brand) 30%, transparent);
          animation: greeting-breathe 8s ease-in-out infinite;
          will-change: transform, opacity;
        }
        @keyframes greeting-breathe {
          0%,100% { transform: translate(0,0) scale(1); opacity: 0.45; }
          50%     { transform: translate(-10px, 8px) scale(1.06); opacity: 0.65; }
        }
        @media (prefers-reduced-motion: reduce) {
          .greeting-orb { animation: none !important; }
        }
      `}</style>
    </div>
  );
}

/* --------------------- Next Best Action --------------------- */

type Rec = { title: string; reason: string; to: string; label: string; slug?: StudyFeatureSlug };

function pickNextAction(activity: StudyFeatureActivityMap): Rec {
  const last = lastUsedFeature(activity);
  const visits = totalVisits(activity);
  const dp = dayPart();

  if (visits === 0) {
    return {
      title: "Generate your first notes",
      reason: "A quick 2-minute setup unlocks flashcards, quizzes and mind maps automatically.",
      to: "/notes/workspace",
      label: "Start with Notes",
      slug: "notes",
    };
  }

  if (last) {
    const hoursAgo = (Date.now() - last.when) / 3_600_000;
    if (hoursAgo < 6) {
      return {
        title: `Continue ${last.f.shortLabel}`,
        reason: "Returning within a few hours retains 40% more than restarting cold tomorrow.",
        to: last.f.primaryTo,
        label: last.f.primaryLabel,
        slug: last.slug,
      };
    }
  }

  if (dp === "morning") {
    return {
      title: "Warm up with a quick quiz",
      reason: "Active recall in the morning improves long-term retention by ~18%.",
      to: "/ai/quiz-studio",
      label: "Start Quiz",
      slug: "quiz",
    };
  }
  if (dp === "evening" || dp === "night") {
    return {
      title: "Review flashcards due today",
      reason: "Spaced repetition works best when reviews happen the same day they're due.",
      to: "/ai/flashcards-studio",
      label: "Review Flashcards",
      slug: "flashcards",
    };
  }
  return {
    title: "Revisit yesterday's weak topics",
    reason: "A short revision now prevents forgetting before your next study block.",
    to: "/mistake-book",
    label: "Open Mistake Book",
  };
}

export function NextBestAction() {
  const [activity, setActivity] = useState<StudyFeatureActivityMap>({});
  useEffect(() => { setActivity(readStudyFeatureActivity()); }, []);
  const rec = useMemo(() => pickNextAction(activity), [activity]);

  return (
    <div className="next-action relative flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card p-5 sm:p-6">
      <div className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800">
        <Lightbulb className="size-3" aria-hidden />
        Next best action
      </div>
      <h3 className="font-heading text-lg font-black leading-snug sm:text-xl">{rec.title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{rec.reason}</p>
      <div className="mt-4">
        <Link
          to={rec.to as any}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-bold text-background shadow-[var(--shadow-brand)] transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {rec.label}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

/* --------------------- Learning Timeline --------------------- */

type TimelineItem = { label: string; state: "done" | "todo" | "upcoming"; to?: string };
type TimelineGroup = { title: string; items: TimelineItem[] };

function buildTimeline(activity: StudyFeatureActivityMap): TimelineGroup[] {
  const today: TimelineItem[] = [];
  const now = Date.now();
  const dayMs = 24 * 3_600_000;

  // Anything opened in the last 24h counts as "done today".
  for (const f of STUDY_FEATURES) {
    const a = activity[f.slug];
    if (a?.lastOpenedAt && now - a.lastOpenedAt < dayMs) {
      today.push({ label: `${f.shortLabel} session`, state: "done", to: f.primaryTo });
    }
  }

  // Add a couple of pending items based on time-of-day.
  const dp = dayPart();
  if (dp === "morning" || dp === "afternoon") {
    today.push({ label: "Quick quiz to warm up recall", state: "todo", to: "/ai/quiz-studio" });
  }
  today.push({ label: "Flashcards due today", state: "todo", to: "/ai/flashcards-studio" });

  const tomorrow: TimelineItem[] = [
    { label: "Mind map for today's topic", state: "upcoming", to: "/mind-maps" },
    { label: "Read one PDF chapter", state: "upcoming", to: "/ai/pdf" },
  ];

  const later: TimelineItem[] = [
    { label: "Weekend mock test", state: "upcoming", to: "/ai/mock-tests" },
    { label: "PYQ revision session", state: "upcoming", to: "/pyqs" },
  ];

  return [
    { title: "Today",    items: today.slice(0, 4) },
    { title: "Tomorrow", items: tomorrow },
    { title: "This week",items: later },
  ];
}

export function LearningTimeline() {
  const [activity, setActivity] = useState<StudyFeatureActivityMap>({});
  useEffect(() => { setActivity(readStudyFeatureActivity()); }, []);
  const groups = useMemo(() => buildTimeline(activity), [activity]);

  return (
    <section aria-label="Learning timeline" className="rounded-3xl border border-border/60 bg-card p-5 sm:p-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="grid size-8 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden>
            <Calendar className="size-4" />
          </div>
          <h3 className="font-heading text-base font-extrabold">Your learning timeline</h3>
        </div>
        <span className="text-[11px] font-semibold text-muted-foreground">Adaptive plan · updates live</span>
      </header>
      <div className="grid gap-4 sm:grid-cols-3">
        {groups.map((g) => (
          <div key={g.title} className="rounded-2xl border border-border/60 bg-background/60 p-3">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{g.title}</div>
            <ul className="space-y-1.5">
              {g.items.length === 0 ? (
                <li className="text-xs text-muted-foreground">Nothing here yet.</li>
              ) : (
                g.items.map((it, i) => (
                  <li key={`${g.title}-${i}`}>
                    <Link
                      to={(it.to ?? "/classroom") as any}
                      className={`group flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold transition hover:bg-muted ${it.state === "done" ? "text-muted-foreground" : "text-foreground"}`}
                    >
                      {it.state === "done" ? (
                        <CheckCircle2 className="size-3.5 text-emerald-600" aria-hidden />
                      ) : (
                        <Circle className="size-3.5 text-muted-foreground/60" aria-hidden />
                      )}
                      <span className={`min-w-0 truncate ${it.state === "done" ? "line-through decoration-1" : ""}`}>{it.label}</span>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/* --------------------- Milestone celebration --------------------- */

const MILESTONE_KEY = "anusandhan.classroom.milestones.v1";

function readMilestones(): Record<string, true> {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(window.localStorage.getItem(MILESTONE_KEY) || "{}"); } catch { return {}; }
}

function writeMilestones(m: Record<string, true>) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MILESTONE_KEY, JSON.stringify(m));
}

function checkMilestone(activity: StudyFeatureActivityMap): { id: string; title: string; message: string } | null {
  const seen = readMilestones();
  const visits = totalVisits(activity);
  const notes = activity["notes"]?.visits ?? 0;
  const quiz = activity["quiz"]?.visits ?? 0;
  const flash = activity["flashcards"]?.visits ?? 0;

  const candidates: Array<{ id: string; ok: boolean; title: string; message: string }> = [
    { id: "first-visit", ok: visits >= 1, title: "First step taken", message: "Your study desk is officially open." },
    { id: "first-notes", ok: notes >= 1, title: "First notes generated", message: "Great work — Anusandhan is learning what you study." },
    { id: "five-quizzes", ok: quiz >= 5, title: "Five quizzes complete", message: "You're getting stronger at active recall." },
    { id: "hundred-cards", ok: flash * 24 >= 100, title: "100 flashcards mastered", message: "Long-term memory is being built card by card." },
    { id: "streak-ten", ok: visits >= 10, title: "Ten sessions logged", message: "Consistency is the real superpower — keep going." },
  ];

  for (const c of candidates) {
    if (c.ok && !seen[c.id]) return c;
  }
  return null;
}

export function CelebrationOverlay() {
  const [show, setShow] = useState<{ id: string; title: string; message: string } | null>(null);

  useEffect(() => {
    const activity = readStudyFeatureActivity();
    const m = checkMilestone(activity);
    if (m) {
      setShow(m);
      const seen = readMilestones();
      seen[m.id] = true;
      writeMilestones(seen);
      const t = setTimeout(() => setShow(null), 4200);
      return () => clearTimeout(t);
    }
  }, []);

  if (!show) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="celebration pointer-events-none fixed left-1/2 top-6 z-50 -translate-x-1/2"
    >
      <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-border/60 bg-card px-4 py-2.5 shadow-[var(--shadow-pop)]">
        <span className="grid size-8 place-items-center rounded-full bg-amber-100 text-amber-700">
          <Flame className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <div className="text-sm font-black leading-tight">{show.title}</div>
          <div className="truncate text-xs text-muted-foreground">{show.message}</div>
        </div>
        <button
          type="button"
          onClick={() => setShow(null)}
          className="ml-1 text-[11px] font-bold text-muted-foreground hover:text-foreground"
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
      {/* subtle sparkles */}
      <div aria-hidden className="celebration-sparks">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className={`spark spark-${i}`} />
        ))}
      </div>
      <style>{`
        .celebration { animation: cel-in 320ms var(--ease-emphasized) both; }
        @keyframes cel-in { 0% { transform: translate(-50%, -8px); opacity: 0; } 100% { transform: translate(-50%, 0); opacity: 1; } }
        .celebration-sparks { position: absolute; inset: 0; pointer-events: none; }
        .spark { position: absolute; top: 50%; left: 50%; width: 4px; height: 4px; border-radius: 999px; background: color-mix(in oklab, var(--brand) 70%, #f59e0b); opacity: 0; animation: spark-out 1400ms ease-out forwards; }
        .spark-0 { animation-delay: 60ms;  --dx: -40px; --dy: -18px; }
        .spark-1 { animation-delay: 120ms; --dx:  50px; --dy: -22px; }
        .spark-2 { animation-delay: 180ms; --dx: -70px; --dy:  12px; }
        .spark-3 { animation-delay: 240ms; --dx:  80px; --dy:  16px; }
        .spark-4 { animation-delay: 300ms; --dx: -20px; --dy: -32px; }
        .spark-5 { animation-delay: 360ms; --dx:  28px; --dy: -30px; }
        @keyframes spark-out {
          0%   { transform: translate(-50%, -50%) scale(0.6); opacity: 0; }
          20%  { opacity: 1; }
          100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1); opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .celebration, .spark { animation: none !important; }
          .spark { display: none; }
        }
      `}</style>
    </div>
  );
}

/* --------------------- Composed section --------------------- */

export function ClassroomIntelligence({ name }: { name?: string | null }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <DynamicGreeting name={name} />
        <NextBestAction />
      </div>
      <LearningTimeline />
    </div>
  );
}
