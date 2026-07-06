// Teacher-experience UI components for the Mock Test Studio.
// Purely presentational; no persistence. Consumes helpers from mock-teacher.

import {
  Sparkles, Play, Clock, Target, BookOpen, Brain, Gauge, Timer,
  Trophy, Zap, TrendingUp, Award, RotateCcw, ChevronRight, Activity,
  Check, X, Flag, Bookmark,
} from "lucide-react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import {
  preflightFor, resumeStatsFor, achievementsFor, memoryNotesFor,
  journalFor, replayTimelineFor,
  type Achievement, type Preflight,
} from "@/lib/mock-teacher";

function fmtTime(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
function fmtDate(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/* ============================== PREFLIGHT ============================== */

export function PreflightScreen({
  test, allAttempts, onStart, onCancel,
}: {
  test: MockTest;
  allAttempts: MockAttempt[];
  onStart: () => void;
  onCancel: () => void;
}) {
  const p: Preflight = preflightFor(test, allAttempts);
  const mix = p.difficultyMix;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center gap-2">
        <button onClick={onCancel} className="text-sm text-muted-foreground hover:text-foreground transition inline-flex items-center gap-1">
          <ChevronRight className="size-4 rotate-180" /> Back
        </button>
      </div>

      <section className="relative overflow-hidden rounded-3xl border border-slate-800/60 bg-slate-950 text-slate-100 p-6 md:p-8">
        <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/70 to-transparent" />
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              <Sparkles className="size-3.5 text-indigo-300" /> Pre-test briefing
            </div>
            <h1 className="font-heading text-2xl md:text-3xl font-semibold tracking-tight mt-3 truncate">{p.title}</h1>
            <p className="text-slate-400 mt-2 text-sm">A calm minute here saves ten inside the paper.</p>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-widest text-slate-500">Readiness</div>
            <div className="text-3xl font-semibold tabular-nums text-indigo-300">{p.readiness}%</div>
            {p.bestPrior && (
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">Best {p.bestPrior.pct}% · {fmtDate(p.bestPrior.when)}</div>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 mt-6">
          <MetaPill icon={BookOpen} label="Questions" value={String(p.totalQuestions)} />
          <MetaPill icon={Clock} label="Duration" value={`${p.durationMinutes} min`} />
          <MetaPill icon={Target} label="Total marks" value={String(p.totalMarks)} />
          <MetaPill icon={Gauge} label="Suggested pace" value={`${p.recommendedPacePerQ}s / q`} />
        </div>
      </section>

      <div className="grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4">
        <div className="rounded-3xl border border-indigo-200/70 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/30 p-5 md:p-6">
          <div className="flex items-start gap-4">
            <div className="size-11 rounded-2xl bg-indigo-600 text-white grid place-items-center shrink-0"><Sparkles className="size-5" /></div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-700 dark:text-indigo-300">Raman's note</div>
              <p className="mt-1 text-[15px] leading-relaxed">{p.ramanNote}</p>
              {p.weakTopics.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] uppercase tracking-widest text-muted-foreground">Watch:</span>
                  {p.weakTopics.map(t => (
                    <span key={t} className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200">{t}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-card p-5">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground mb-2">Difficulty mix</div>
          <div className="space-y-2">
            {(["easy", "medium", "hard"] as const).map(k => {
              const n = mix[k] || 0;
              const pct = p.totalQuestions ? Math.round((n / p.totalQuestions) * 100) : 0;
              const color = k === "easy" ? "bg-emerald-500" : k === "medium" ? "bg-amber-500" : "bg-rose-500";
              return (
                <div key={k}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="capitalize font-medium">{k}</span>
                    <span className="text-muted-foreground tabular-nums">{n} · {pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className={`h-full ${color} transition-all duration-500`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 pt-4 border-t border-border text-xs text-muted-foreground">
            Negative marking: <span className="font-semibold text-foreground tabular-nums">{p.negativeMarking > 0 ? `−${p.negativeMarking}` : "None"}</span>
          </div>
        </div>
      </div>

      {(p.topics.length > 0 || p.subjects.length > 0) && (
        <div className="rounded-3xl border border-border bg-card p-5">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground mb-2">Topics you'll see</div>
          <div className="flex flex-wrap gap-1.5">
            {p.subjects.map(s => (
              <span key={s} className="text-xs px-2 py-1 rounded-full bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-medium">{s}</span>
            ))}
            {p.topics.map(t => (
              <span key={t} className="text-xs px-2 py-1 rounded-full border border-border text-muted-foreground">{t}</span>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={onStart}
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-xl font-semibold shadow-lg shadow-indigo-500/20 transition"
        >
          <Play className="size-4" /> Start mock test
        </button>
      </div>
    </div>
  );
}

function MetaPill({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="px-3 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700">
      <div className="text-[10px] uppercase tracking-widest text-slate-400 flex items-center gap-1.5"><Icon className="size-3" />{label}</div>
      <div className="font-semibold tabular-nums mt-0.5">{value}</div>
    </div>
  );
}

/* ============================== RESUME CARD ============================== */

export function ResumeCard({
  test, attempt, onContinue, onRestart,
}: {
  test: MockTest;
  attempt: MockAttempt;
  onContinue: () => void;
  onRestart?: () => void;
}) {
  const s = resumeStatsFor(test, attempt);
  return (
    <div className="p-5 rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/30 animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-widest text-indigo-700 dark:text-indigo-300 font-semibold">Resume your test</div>
          <div className="font-heading font-semibold truncate mt-0.5">{test.title}</div>
          <div className="text-xs text-muted-foreground mt-1 tabular-nums">
            {s.completed} answered · {s.remaining} remaining · {fmtTime(s.remainingSec)} left
            {s.lastTopic && <> · last on <span className="text-foreground font-medium">{s.lastTopic}</span></>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Est. to finish</div>
          <div className="text-lg font-semibold tabular-nums">{fmtTime(s.estimatedToFinishSec)}</div>
        </div>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-white/40 dark:bg-slate-900/40 overflow-hidden">
        <div className="h-full bg-indigo-500 transition-all duration-500" style={{ width: `${s.progressPct}%` }} />
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button onClick={onContinue} className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-semibold text-sm transition">
          <Play className="size-4" /> Continue test
        </button>
        {onRestart && (
          <button onClick={onRestart} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground px-3 py-2 rounded-xl transition">
            <RotateCcw className="size-4" /> Restart
          </button>
        )}
      </div>
    </div>
  );
}

/* ============================== ACHIEVEMENTS ============================== */

const ACH_ICON: Record<Achievement["kind"], any> = {
  personal_best: Trophy, fastest: Zap, highest_accuracy: Target,
  confidence_up: Brain, time_mgmt_up: Timer, streak: Award,
};

export function AchievementBar({
  test, attempt, all,
}: { test: MockTest; attempt: MockAttempt; all: MockAttempt[] }) {
  const items = achievementsFor(test, attempt, all);
  if (!items.length) return null;
  return (
    <section className="rounded-3xl border border-amber-200/70 dark:border-amber-900/40 bg-gradient-to-br from-amber-50/70 to-yellow-50/60 dark:from-amber-950/30 dark:to-yellow-950/20 p-5 animate-fade-in">
      <div className="text-[11px] uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300 font-semibold mb-3 inline-flex items-center gap-1.5">
        <Sparkles className="size-3.5" /> Achievement moments
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {items.map(a => {
          const Icon = ACH_ICON[a.kind];
          return (
            <div key={a.kind} className="flex items-start gap-3 p-3 rounded-2xl bg-white/70 dark:bg-slate-900/40 border border-amber-200/60 dark:border-amber-900/40">
              <div className="size-9 rounded-xl bg-amber-500 text-white grid place-items-center shrink-0"><Icon className="size-4" /></div>
              <div className="min-w-0">
                <div className="font-semibold text-sm">{a.label}</div>
                <div className="text-xs text-muted-foreground">{a.detail}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ============================== RAMAN MEMORY ============================== */

export function RamanMemory({
  test, attempt, all,
}: { test: MockTest; attempt: MockAttempt; all: MockAttempt[] }) {
  const notes = memoryNotesFor(test, attempt, all);
  if (!notes.length) return null;
  return (
    <section className="rounded-3xl border border-border bg-card p-5 animate-fade-in">
      <div className="flex items-center gap-2 mb-3">
        <Brain className="size-4 text-indigo-500" />
        <h3 className="font-heading font-semibold">Raman remembers</h3>
        <span className="text-xs text-muted-foreground ml-1">compared with previous attempts</span>
      </div>
      <ul className="space-y-1.5">
        {notes.map((n, i) => (
          <li key={i} className={`text-sm pl-3 border-l-2 ${
            n.tone === "ok" ? "border-emerald-500 text-emerald-800 dark:text-emerald-300" :
            n.tone === "warn" ? "border-amber-500 text-amber-800 dark:text-amber-300" :
            "border-indigo-500 text-foreground"
          }`}>{n.text}</li>
        ))}
      </ul>
    </section>
  );
}

/* ============================== TEACHER JOURNAL ============================== */

export function TeacherJournal({
  tests, attempts, onOpen,
}: {
  tests: MockTest[];
  attempts: MockAttempt[];
  onOpen?: (attemptId: string) => void;
}) {
  const entries = journalFor(tests, attempts, 6);
  return (
    <div className="p-6 rounded-3xl bg-card border border-border">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="size-4 text-indigo-500" />
          <h3 className="font-heading font-semibold">Teacher journal</h3>
        </div>
        <span className="text-xs text-muted-foreground">Raman's notes across your attempts</span>
      </div>
      {entries.length === 0 ? (
        <div className="text-sm text-muted-foreground py-6 text-center border border-dashed border-border rounded-2xl">
          Complete a mock test to receive your first teacher note.
        </div>
      ) : (
        <ol className="relative border-l border-border ml-2 space-y-4">
          {entries.map(e => (
            <li key={e.attemptId} className="pl-4 relative">
              <span className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-indigo-500 ring-4 ring-background" />
              <button
                type="button"
                onClick={() => onOpen?.(e.attemptId)}
                className="w-full text-left group"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] uppercase tracking-widest text-muted-foreground tabular-nums">{fmtDate(e.when)}</div>
                    <div className="font-medium truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">{e.testTitle}</div>
                  </div>
                  <div className={`text-sm font-semibold tabular-nums shrink-0 ${
                    e.scorePct >= 70 ? "text-emerald-600 dark:text-emerald-400" :
                    e.scorePct >= 40 ? "text-amber-600 dark:text-amber-400" :
                    "text-rose-600 dark:text-rose-400"
                  }`}>{e.scorePct}%</div>
                </div>
                {e.notes.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5">
                    {e.notes.map((n, i) => (
                      <li key={i} className="text-xs text-muted-foreground">· {n}</li>
                    ))}
                  </ul>
                )}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ============================== EXAM REPLAY ============================== */

export function ExamReplay({ test, attempt }: { test: MockTest; attempt: MockAttempt }) {
  const events = replayTimelineFor(test, attempt);
  const maxT = Math.max(1, ...events.map(e => e.timeSec));
  return (
    <details className="p-6 rounded-3xl bg-card border border-border group">
      <summary className="cursor-pointer font-heading font-semibold flex items-center gap-2">
        <Activity className="size-4 text-indigo-500" />
        Exam replay
        <span className="text-xs text-muted-foreground font-normal ml-1">how the paper unfolded</span>
      </summary>
      <div className="mt-4 space-y-1.5">
        {events.map(e => {
          const pctBar = Math.round((e.timeSec / maxT) * 100);
          const tone =
            !e.attempted ? "muted" :
            e.correct ? "ok" : "err";
          const bandColor =
            e.band === "quick" ? "bg-sky-500" :
            e.band === "slow" ? "bg-amber-500" :
            "bg-indigo-500";
          return (
            <div key={e.qid} className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 py-1.5">
              <div className={`text-xs font-bold text-center tabular-nums rounded-md py-1 ${
                tone === "ok" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" :
                tone === "err" ? "bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300" :
                "bg-muted text-muted-foreground"
              }`}>{e.index + 1}</div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="truncate">{e.topic} · {e.difficulty}</span>
                  {e.marked && <Flag className="size-3 text-amber-500 shrink-0" aria-label="marked" />}
                  {e.confidence && (
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      e.confidence === "high" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" :
                      e.confidence === "med"  ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300" :
                      "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    }`}>{e.confidence}</span>
                  )}
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div className={`h-full ${bandColor} transition-all duration-500`} style={{ width: `${pctBar}%` }} />
                </div>
              </div>
              <div className="text-xs tabular-nums text-muted-foreground w-14 text-right">
                {e.timeSec > 0 ? `${e.timeSec}s` : "—"}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-sky-500" /> Quick</span>
        <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-indigo-500" /> Normal</span>
        <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-amber-500" /> Slow</span>
      </div>
    </details>
  );
}
