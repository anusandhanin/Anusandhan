import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Play, Sparkles, X } from "lucide-react";
import {
  STUDY_FEATURES,
  getStudyFeature,
  type StudyFeatureConfig,
  type StudyFeatureSlug,
} from "./study-feature-workspace";

const SESSION_KEY = "anusandhan.study_session.v1";
const TIMELINE_KEY = "anusandhan.study_timeline.v1";

export type StudySessionTemplate = {
  id: string;
  label: string;
  minutes: number;
  steps: StudyFeatureSlug[];
};

export const STUDY_SESSION_TEMPLATES: StudySessionTemplate[] = [
  { id: "quick", label: "Quick Revision", minutes: 15, steps: ["notes", "flashcards", "quiz"] },
  { id: "deep", label: "Deep Learning", minutes: 45, steps: ["notes", "mind-maps", "ai-explain", "quiz"] },
  { id: "exam", label: "Exam Practice", minutes: 60, steps: ["pyqs", "mock-tests", "flashcards", "notes"] },
];

export type StudySession = {
  templateId: string;
  label: string;
  steps: StudyFeatureSlug[];
  currentIndex: number;
  completed: StudyFeatureSlug[];
  startedAt: number;
};

export type TimelineEntry = {
  ts: number;
  slug: StudyFeatureSlug;
  label: string;
  kind: "visit" | "complete" | "session-start" | "session-end";
};

export function readSession(): StudySession | null {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(window.localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
}
export function writeSession(session: StudySession | null) {
  if (typeof window === "undefined") return;
  if (!session) window.localStorage.removeItem(SESSION_KEY);
  else window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  try { window.dispatchEvent(new CustomEvent("anusandhan:study-session")); } catch { /* noop */ }
}
export function readTimeline(): TimelineEntry[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(window.localStorage.getItem(TIMELINE_KEY) || "[]"); } catch { return []; }
}
export function appendTimeline(entry: TimelineEntry) {
  if (typeof window === "undefined") return;
  const next = [entry, ...readTimeline()].slice(0, 40);
  window.localStorage.setItem(TIMELINE_KEY, JSON.stringify(next));
}

export function startStudySession(template: StudySessionTemplate) {
  const session: StudySession = {
    templateId: template.id,
    label: template.label,
    steps: template.steps,
    currentIndex: 0,
    completed: [],
    startedAt: Date.now(),
  };
  writeSession(session);
  appendTimeline({ ts: Date.now(), slug: template.steps[0], label: `Started ${template.label}`, kind: "session-start" });
}

export function advanceSession(currentSlug: StudyFeatureSlug): StudySession | null {
  const session = readSession();
  if (!session) return null;
  const idx = session.steps.indexOf(currentSlug);
  if (idx < 0) return session;
  const completed = Array.from(new Set([...session.completed, currentSlug]));
  const nextIndex = Math.min(session.steps.length, idx + 1);
  const feature = getStudyFeature(currentSlug);
  appendTimeline({
    ts: Date.now(),
    slug: currentSlug,
    label: `Completed ${feature?.shortLabel ?? currentSlug}`,
    kind: "complete",
  });
  if (nextIndex >= session.steps.length) {
    appendTimeline({ ts: Date.now(), slug: currentSlug, label: `Finished ${session.label}`, kind: "session-end" });
    writeSession(null);
    return null;
  }
  const next: StudySession = { ...session, currentIndex: nextIndex, completed };
  writeSession(next);
  return next;
}

export function endSession() {
  const s = readSession();
  if (s) appendTimeline({ ts: Date.now(), slug: s.steps[s.currentIndex] ?? s.steps[0], label: `Ended ${s.label}`, kind: "session-end" });
  writeSession(null);
}

function useSession(): StudySession | null {
  const [session, setSession] = useState<StudySession | null>(() => readSession());
  useEffect(() => {
    const sync = () => setSession(readSession());
    sync();
    window.addEventListener("anusandhan:study-session", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("anusandhan:study-session", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return session;
}

export function StudySessionBar({ feature }: { feature: StudyFeatureConfig }) {
  const session = useSession();
  const activeIsCurrent = session && session.steps[session.currentIndex] === feature.slug;
  const nextStep = useMemo(() => {
    if (!session) return null;
    const idx = session.steps.indexOf(feature.slug);
    if (idx < 0 || idx + 1 >= session.steps.length) return null;
    return getStudyFeature(session.steps[idx + 1]) ?? null;
  }, [session, feature.slug]);

  if (!session) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-3xl border border-dashed border-border bg-card/50 p-3">
        <Sparkles className="size-4 text-brand" aria-hidden />
        <span className="text-xs font-bold text-muted-foreground">Start a guided session:</span>
        {STUDY_SESSION_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => startStudySession(tpl)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-bold transition hover:border-brand/50 hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Play className="size-3" aria-hidden /> {tpl.label} · {tpl.minutes}m
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-3xl border border-brand/30 bg-brand-soft/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-black text-brand">
          {session.label} · Step {Math.min(session.currentIndex + 1, session.steps.length)} of {session.steps.length}
        </div>
        <button
          type="button"
          onClick={endSession}
          className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-background px-2 text-[11px] font-bold text-muted-foreground transition hover:text-foreground"
          aria-label="End study session"
        >
          <X className="size-3" aria-hidden /> End
        </button>
      </div>
      <ol className="mt-2 flex flex-wrap items-center gap-1.5">
        {session.steps.map((slug, index) => {
          const info = getStudyFeature(slug);
          const done = session.completed.includes(slug);
          const current = index === session.currentIndex;
          return (
            <li key={slug} className="flex items-center gap-1.5">
              <Link
                to={"/classroom/features/$feature" as any}
                params={{ feature: slug } as any}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold transition ${
                  current
                    ? "bg-brand text-brand-foreground"
                    : done
                    ? "bg-background text-brand"
                    : "bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {done ? <CheckCircle2 className="size-3" aria-hidden /> : null}
                {info?.shortLabel ?? slug}
              </Link>
              {index < session.steps.length - 1 ? <ArrowRight className="size-3 text-muted-foreground" aria-hidden /> : null}
            </li>
          );
        })}
      </ol>
      {activeIsCurrent && nextStep ? (
        <button
          type="button"
          onClick={() => advanceSession(feature.slug)}
          className="mt-3 inline-flex h-9 items-center gap-2 rounded-full bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Mark done · Next: {nextStep.shortLabel} <ArrowRight className="size-3.5" aria-hidden />
        </button>
      ) : activeIsCurrent ? (
        <button
          type="button"
          onClick={() => advanceSession(feature.slug)}
          className="mt-3 inline-flex h-9 items-center gap-2 rounded-full bg-brand px-4 text-xs font-bold text-brand-foreground transition hover:opacity-90"
        >
          Finish session <CheckCircle2 className="size-3.5" aria-hidden />
        </button>
      ) : (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Jump to the current step to continue where you left off.
        </p>
      )}
    </div>
  );
}

export function StudyTimelineWidget({ limit = 6 }: { limit?: number }) {
  const [entries, setEntries] = useState<TimelineEntry[]>(() => readTimeline());
  useEffect(() => {
    const sync = () => setEntries(readTimeline());
    sync();
    window.addEventListener("anusandhan:study-session", sync);
    return () => window.removeEventListener("anusandhan:study-session", sync);
  }, []);
  if (!entries.length) {
    return (
      <p className="text-xs text-muted-foreground">
        Your learning timeline appears here as you complete study steps.
      </p>
    );
  }
  return (
    <ol className="space-y-2">
      {entries.slice(0, limit).map((entry) => {
        const info = getStudyFeature(entry.slug);
        const time = new Date(entry.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const Icon = info?.icon;
        return (
          <li key={`${entry.ts}-${entry.slug}`} className="flex items-start gap-3 rounded-2xl bg-muted/50 p-2.5">
            <span className="text-[11px] font-black text-muted-foreground tabular-nums">{time}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-bold">
                {Icon ? <Icon className="size-3.5 text-brand" aria-hidden /> : null}
                {entry.label}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export { STUDY_FEATURES };
