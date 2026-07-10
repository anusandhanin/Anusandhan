// Daily Briefing panel — proactive morning summary + intelligent AI cards.
// Hybrid UX: auto-open once per day, dismissible; then collapses to a persistent
// "Today's Briefing" card that can be reopened at any time.
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Sunrise, Sun, Sunset, Moon, X, ChevronRight, Sparkles,
  Target, RefreshCw, AlertCircle, TrendingUp, CheckCircle2, Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import {
  useDailyBriefing, isBriefingDismissed, setBriefingDismissed,
  type IntelligentCard,
} from "@/lib/daily-briefing";
import { AppCard } from "@/components/app/ui";

const greetingText = {
  morning: "Good morning",
  afternoon: "Good afternoon",
  evening: "Good evening",
  night: "Working late",
} as const;
const greetingIcon = { morning: Sunrise, afternoon: Sun, evening: Sunset, night: Moon } as const;

const cardIcon: Record<IntelligentCard["kind"], typeof Target> = {
  focus: Target,
  review: RefreshCw,
  attention: AlertCircle,
  improved: TrendingUp,
  almost: CheckCircle2,
};

export function DailyBriefing() {
  const { user } = useAuth();
  const { data: briefing, isLoading } = useDailyBriefing();
  const [open, setOpen] = useState(false);

  // Auto-open once per day per user
  useEffect(() => {
    if (!briefing || !user) return;
    setOpen(!isBriefingDismissed(user.id, briefing.dateKey));
  }, [briefing?.dateKey, user?.id]);

  const dismiss = () => {
    if (briefing && user) setBriefingDismissed(user.id, briefing.dateKey, true);
    setOpen(false);
  };
  const reopen = () => setOpen(true);

  const firstName = useMemo(() => {
    const n = user?.user_metadata?.full_name as string | undefined;
    return n ? n.split(" ")[0] : user?.email?.split("@")[0] ?? "there";
  }, [user]);

  if (isLoading || !briefing) return null;
  const GIcon = greetingIcon[briefing.greeting];

  return (
    <div className="space-y-3">
      {open ? (
        <section
          className={cn(
            "relative rounded-2xl border border-border/60 bg-card p-5 sm:p-6",
            "shadow-sm animate-in fade-in-0 slide-in-from-top-2 duration-300 motion-reduce:animate-none",
          )}
          aria-labelledby="briefing-heading"
        >
          <button
            type="button"
            onClick={dismiss}
            className="absolute right-3 top-3 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Dismiss briefing"
          >
            <X className="size-4" aria-hidden />
          </button>

          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground font-medium">
            <GIcon className="size-3.5" aria-hidden />
            Today's briefing
          </div>
          <h2 id="briefing-heading" className="mt-1 font-heading text-xl sm:text-2xl font-semibold text-foreground">
            {greetingText[briefing.greeting]}, {firstName}
          </h2>

          {/* Yesterday recap */}
          {(briefing.yesterday.subjects.length > 0 ||
            briefing.yesterday.flashcardsReviewed > 0 ||
            briefing.yesterday.quizzesCompleted > 0 ||
            briefing.yesterday.notesTouched > 0) && (
            <div className="mt-4">
              <p className="text-xs font-medium text-muted-foreground">Yesterday</p>
              <ul className="mt-1.5 space-y-1 text-sm text-foreground">
                {briefing.yesterday.subjects.length > 0 && (
                  <li>• You studied {briefing.yesterday.subjects.slice(0, 3).join(", ")}</li>
                )}
                {briefing.yesterday.flashcardsReviewed > 0 && (
                  <li>• {briefing.yesterday.flashcardsReviewed} flashcard{briefing.yesterday.flashcardsReviewed > 1 ? "s" : ""} reviewed</li>
                )}
                {briefing.yesterday.quizzesCompleted > 0 && (
                  <li>• {briefing.yesterday.quizzesCompleted} quiz{briefing.yesterday.quizzesCompleted > 1 ? "zes" : ""} completed</li>
                )}
                {briefing.yesterday.notesTouched > 0 && (
                  <li>• {briefing.yesterday.notesTouched} note{briefing.yesterday.notesTouched > 1 ? "s" : ""} touched</li>
                )}
              </ul>
            </div>
          )}

          {/* Mastery */}
          {briefing.masteryBySubject.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-muted-foreground">Current mastery</p>
              <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {briefing.masteryBySubject.map((m) => (
                  <div key={m.subject} className="rounded-lg bg-muted/40 px-3 py-2">
                    <p className="text-xs text-muted-foreground truncate">{m.subject}</p>
                    <p className="text-sm font-semibold text-foreground">{Math.round(m.mastery * 100)}%</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Priorities */}
          {briefing.priorities.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-muted-foreground">Today's priorities</p>
              <ul className="mt-1.5 space-y-1.5">
                {briefing.priorities.map((p, i) => (
                  <li key={i}>
                    <Link
                      to={p.to}
                      className="group flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 -mx-2 hover:bg-muted/60"
                    >
                      <span className="min-w-0">
                        <span className="text-sm text-foreground">{p.label}</span>
                        <span className="ml-2 text-xs text-muted-foreground">{p.reason}</span>
                      </span>
                      <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground shrink-0" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between gap-3 pt-3 border-t border-border/50">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5" aria-hidden />
              Estimated {briefing.estimatedMinutes} min
            </span>
            {briefing.priorities[0] && (
              <Link
                to={briefing.priorities[0].to}
                className="inline-flex items-center gap-1.5 rounded-full bg-brand text-brand-foreground h-9 px-4 text-sm font-medium hover:opacity-95"
              >
                Continue study
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            )}
          </div>
        </section>
      ) : (
        <button
          type="button"
          onClick={reopen}
          className="w-full flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card px-4 py-2.5 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Sparkles className="size-4 text-brand shrink-0" aria-hidden />
            <span className="text-sm text-foreground truncate">
              Today's briefing
              {briefing.priorities[0] && (
                <span className="text-muted-foreground"> — {briefing.priorities[0].label}</span>
              )}
            </span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground shrink-0" aria-hidden />
        </button>
      )}

      {/* Intelligent dashboard cards */}
      {briefing.cards.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {briefing.cards.slice(0, 6).map((c) => {
            const Icon = cardIcon[c.kind];
            return (
              <Link
                key={c.id}
                to={c.to}
                className="group rounded-xl border border-border/60 bg-card p-4 hover:border-border transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <Icon className="size-4 text-brand" aria-hidden />
                  {c.metric && <span className="text-xs text-muted-foreground">{c.metric}</span>}
                </div>
                <p className="mt-2 text-xs uppercase tracking-wide text-muted-foreground font-medium">{c.title}</p>
                <p className="mt-0.5 text-sm font-medium text-foreground line-clamp-2">{c.subtitle}</p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
