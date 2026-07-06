import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Sparkles, Brain, ArrowLeft, Trophy, AlertCircle, Target, Zap, Activity,
  TrendingUp, Calendar, Layers, FileText, Network, Image as ImageIcon,
  MessageSquare, Wand2, GraduationCap, Bookmark, Award, BookOpen, ListChecks,
  ChevronRight, Lightbulb, Compass, Clock, BarChart3, Flame, RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import {
  recoveryFor, mentorFor, predictionsFor, recommendationsFor, revisionPlan,
  type RecoveryReport, type WrongQuestion,
} from "@/lib/mock-intelligence";

/* ======================= AI RECOVERY MODE (post-test) ======================= */

export function RecoveryView({
  test, attempt, allTests, allAttempts, onBack, onRetryTest,
}: {
  test: MockTest; attempt: MockAttempt;
  allTests: MockTest[]; allAttempts: MockAttempt[];
  onBack: () => void; onRetryTest: () => void;
}) {
  const report = useMemo(() => recoveryFor(test, attempt), [test, attempt]);
  const [tab, setTab] = useState<"recovery" | "mentor" | "revision" | "weak" | "predict" | "timeline">("recovery");

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 text-white p-7">
        <div className="absolute -top-20 -right-20 size-64 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold opacity-90 mb-2">
              <Sparkles className="size-4 animate-pulse" /> AI Recovery Mode
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px]">Placeholder</span>
            </div>
            <h1 className="font-heading text-3xl font-bold">Let's turn mistakes into mastery</h1>
            <p className="opacity-90 mt-1 max-w-xl text-sm">
              Personalized recovery for <span className="font-semibold">{test.title}</span>.
              Wrong-question intelligence, weak-topic priority list, and one-click learning resources.
            </p>
          </div>
          <button onClick={onBack} className="bg-white/15 hover:bg-white/25 backdrop-blur px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2">
            <ArrowLeft className="size-4" /> Back
          </button>
        </div>
      </div>

      {/* tab pills */}
      <div className="flex flex-wrap gap-2 sticky top-16 z-10 bg-background/80 backdrop-blur rounded-2xl p-2 border border-border">
        {[
          { id: "recovery", label: "Recovery", icon: Zap },
          { id: "mentor",   label: "AI Mentor", icon: Brain },
          { id: "revision", label: "Revision Plans", icon: Calendar },
          { id: "weak",     label: "Weak Topics", icon: AlertCircle },
          { id: "predict",  label: "AI Prediction", icon: TrendingUp },
          { id: "timeline", label: "Timeline", icon: Activity },
        ].map((t) => {
          const Icon = t.icon, active = tab === t.id;
          return (
            <button key={t.id} onClick={() => setTab(t.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${active ? "bg-indigo-600 text-white" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}>
              <Icon className="size-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "recovery" && <RecoveryPanel report={report} onRetryTest={onRetryTest} />}
      {tab === "mentor"   && <MentorPanel tests={allTests} attempts={allAttempts} />}
      {tab === "revision" && <RevisionPanel weak={report.weakTopics.map((w) => w.key)} />}
      {tab === "weak"     && <WeakDashboard tests={allTests} attempts={allAttempts} />}
      {tab === "predict"  && <PredictionPanel tests={allTests} attempts={allAttempts} />}
      {tab === "timeline" && <TimelinePanel tests={allTests} attempts={allAttempts} />}
    </div>
  );
}

/* ============================ Recovery panel ============================ */

function RecoveryPanel({ report, onRetryTest }: { report: RecoveryReport; onRetryTest: () => void }) {
  return (
    <div className="space-y-4">
      {/* metric strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Metric icon={AlertCircle} tint="from-rose-500 to-pink-600" label="Marks Lost" value={`-${report.marksLost}`} />
        <Metric icon={Target}      tint="from-amber-500 to-orange-600" label="Confidence (AI)" value={`${report.confidence}%`} />
        <Metric icon={Zap}         tint="from-emerald-500 to-teal-600" label="Readiness (AI)" value={`${report.readiness}%`} />
        <Metric icon={Trophy}      tint="from-indigo-500 to-violet-600" label="Wrong" value={report.wrong.length} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* priority list */}
        <div className="lg:col-span-2 p-5 rounded-3xl bg-card border border-border">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-heading font-bold flex items-center gap-2"><Lightbulb className="size-4 text-amber-500" /> Learning Priority</h3>
            <span className="text-[10px] uppercase tracking-widest text-muted-foreground">AI placeholder</span>
          </div>
          {report.priority.length === 0 ? (
            <p className="text-sm text-muted-foreground">No weak topics — great job!</p>
          ) : (
            <ol className="space-y-2">
              {report.priority.map((p, i) => (
                <li key={p.topic} className="flex items-start gap-3 p-3 rounded-xl bg-muted/40">
                  <div className="size-7 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">{i + 1}</div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm">{p.topic}</div>
                    <div className="text-xs text-muted-foreground">{p.reason} • {p.effort}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* suggestions */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-50 to-fuchsia-50 dark:from-indigo-950 dark:to-fuchsia-950 border border-indigo-100 dark:border-indigo-900">
          <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><Sparkles className="size-4 text-indigo-600" /> Suggestions</h3>
          <ul className="space-y-2 text-sm">
            {report.suggestions.map((s, i) => (
              <li key={i} className="flex items-start gap-2"><ChevronRight className="size-3.5 mt-1 text-indigo-600 shrink-0" /><span>{s}</span></li>
            ))}
          </ul>
          <button onClick={onRetryTest} className="mt-4 w-full bg-indigo-600 text-white px-3 py-2 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:bg-indigo-700">
            <RotateCcw className="size-4" /> Retry full test
          </button>
        </div>
      </div>

      {/* weak / strong / gaps */}
      <div className="grid lg:grid-cols-3 gap-4">
        <TopicCard title="Weak Topics" rows={report.weakTopics} tone="rose" icon={AlertCircle} />
        <TopicCard title="Strong Topics" rows={report.strongTopics} tone="emerald" icon={Trophy} />
        <div className="p-5 rounded-3xl bg-card border border-border">
          <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><Brain className="size-4 text-violet-600" /> Concept Gaps</h3>
          {report.conceptGaps.length === 0 ? (
            <p className="text-sm text-muted-foreground">No gaps detected.</p>
          ) : (
            <ul className="space-y-2">
              {report.conceptGaps.map((g) => (
                <li key={g.concept} className="text-sm">
                  <div className="font-semibold">{g.concept}</div>
                  <div className="text-xs text-muted-foreground">{g.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Silent Observer — Raman as a teacher who watched from the back row */}
      <ObserverCard notes={report.observerNotes} />

      {/* Pace + Time management + Confidence calibration */}
      <div className="grid lg:grid-cols-3 gap-4">
        <PaceCard pace={report.pace} />
        <TimeMgmtCard tm={report.timeMgmt} />
        <ConfidenceCard cal={report.confidenceCal} />
      </div>

      {report.timeMgmt.slowestQuestions.length > 0 && (
        <div className="p-5 rounded-3xl bg-card border border-border">
          <h3 className="font-heading font-bold mb-3 flex items-center gap-2">
            <Clock className="size-4 text-indigo-600" /> Where your time went
          </h3>
          <ul className="space-y-1.5 text-sm">
            {report.timeMgmt.slowestQuestions.map((s) => (
              <li key={s.index} className="flex items-center justify-between gap-3 py-1.5 border-b border-border last:border-none">
                <span className="min-w-0 truncate">
                  <span className="text-muted-foreground tabular-nums mr-2">Q{s.index}</span>
                  <span className="font-medium">{s.topic}</span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${s.correct ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                    {s.correct ? "Correct" : "Wrong"}
                  </span>
                  <span className="tabular-nums text-muted-foreground text-xs">{Math.round(s.sec)}s</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* wrong question intelligence */}
      <div className="p-5 rounded-3xl bg-card border border-border">
        <h3 className="font-heading font-bold mb-3 flex items-center gap-2">
          <Wand2 className="size-4 text-indigo-600" /> Wrong Question Intelligence
        </h3>
        {report.wrong.length === 0 ? (
          <p className="text-sm text-muted-foreground">Perfect — nothing to fix!</p>
        ) : (
          <div className="space-y-3">
            {report.wrong.map((w, i) => <WrongCard key={w.question.id} idx={i + 1} w={w} />)}
          </div>
        )}
      </div>
    </div>
  );
}

/* -------- Silent observer + intelligence cards (post-test only) -------- */

function ObserverCard({ notes }: { notes: RecoveryReport["observerNotes"] }) {
  if (!notes.length) return null;
  const tone = (t: "praise" | "observe" | "concern") =>
    t === "praise" ? "bg-emerald-500" : t === "concern" ? "bg-rose-500" : "bg-indigo-500";
  return (
    <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 text-slate-100 border border-slate-800">
      <div className="flex items-center gap-3 mb-3">
        <div className="size-10 rounded-2xl bg-white/10 backdrop-blur flex items-center justify-center">
          <Brain className="size-5" />
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-indigo-300 font-semibold">Raman · Silent Observer</div>
          <h3 className="font-heading font-bold text-lg">What I noticed while you were writing</h3>
        </div>
      </div>
      <ul className="grid sm:grid-cols-2 gap-3">
        {notes.map((n, i) => (
          <li key={i} className="flex gap-3 p-3 rounded-2xl bg-white/5 border border-white/10">
            <span className={`mt-1 size-2 rounded-full shrink-0 ${tone(n.tone)}`} />
            <div className="min-w-0">
              <div className="font-semibold text-sm">{n.headline}</div>
              <div className="text-xs text-slate-300 mt-0.5">{n.detail}</div>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-[10px] text-slate-400 mt-3 italic">Raman never speaks during the exam. These notes come from what your attempt showed after you submitted.</p>
    </div>
  );
}

function PaceCard({ pace }: { pace: RecoveryReport["pace"] }) {
  const tone =
    pace.pace === "ahead" ? "text-emerald-600 bg-emerald-500" :
    pace.pace === "behind" ? "text-rose-600 bg-rose-500" :
    "text-indigo-600 bg-indigo-500";
  const [text, bar] = tone.split(" ");
  return (
    <div className="p-5 rounded-3xl bg-card border border-border">
      <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><Activity className={`size-4 ${text}`} /> Pace Analysis</h3>
      <div className="text-3xl font-bold tabular-nums">{pace.avgSecPerAnswered}s <span className="text-sm font-normal text-muted-foreground">/ Q</span></div>
      <div className="text-xs text-muted-foreground">Ideal ~{pace.idealSecPerQ}s · {pace.paceDeltaPct > 0 ? `+${pace.paceDeltaPct}` : pace.paceDeltaPct}% vs ideal</div>
      <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
        <div className={`h-full ${bar}`} style={{ width: `${Math.min(100, pace.usedPct)}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
        <span className="px-2 py-0.5 rounded-full bg-muted">{pace.questionsAnswered} answered</span>
        <span className="px-2 py-0.5 rounded-full bg-muted">{pace.questionsSkipped} skipped</span>
        <span className="px-2 py-0.5 rounded-full bg-muted">{pace.finishedEarlyMin} min buffer</span>
      </div>
      <div className={`mt-3 text-xs font-semibold capitalize ${text}`}>Pace: {pace.pace.replace("-", " ")}</div>
    </div>
  );
}

function TimeMgmtCard({ tm }: { tm: RecoveryReport["timeMgmt"] }) {
  const total = Math.max(1, tm.timeOnCorrectSec + tm.timeOnWrongSec + tm.timeOnSkippedSec);
  const seg = (n: number) => `${Math.round((n / total) * 100)}%`;
  return (
    <div className="p-5 rounded-3xl bg-card border border-border">
      <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><Clock className="size-4 text-indigo-600" /> Time Management</h3>
      <div className="flex h-2 rounded-full overflow-hidden bg-muted">
        <div className="bg-emerald-500" style={{ width: seg(tm.timeOnCorrectSec) }} />
        <div className="bg-rose-500" style={{ width: seg(tm.timeOnWrongSec) }} />
        <div className="bg-slate-400" style={{ width: seg(tm.timeOnSkippedSec) }} />
      </div>
      <div className="flex justify-between text-[10px] uppercase tracking-wider text-muted-foreground mt-1.5">
        <span>Correct {Math.round(tm.timeOnCorrectSec / 60)}m</span>
        <span>Wrong {Math.round(tm.timeOnWrongSec / 60)}m</span>
        <span>Skipped {Math.round(tm.timeOnSkippedSec / 60)}m</span>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3 text-center">
        <StatMini label="Quick wins" value={tm.quickWins} tone="emerald" />
        <StatMini label="Rushed" value={tm.rushedCount} tone="amber" />
        <StatMini label="Overthought" value={tm.overthoughtCount} tone="rose" />
      </div>
      <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
        {tm.insights.slice(0, 2).map((i, k) => (
          <li key={k} className="flex items-start gap-1.5"><ChevronRight className="size-3 mt-0.5 text-indigo-600 shrink-0" />{i}</li>
        ))}
      </ul>
    </div>
  );
}

function StatMini({ label, value, tone }: { label: string; value: number; tone: "emerald" | "amber" | "rose" }) {
  const c = tone === "emerald" ? "text-emerald-600" : tone === "amber" ? "text-amber-600" : "text-rose-600";
  return (
    <div className="p-2 rounded-lg bg-muted/50">
      <div className={`text-lg font-bold tabular-nums ${c}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}

function ConfidenceCard({ cal }: { cal: RecoveryReport["confidenceCal"] }) {
  return (
    <div className="p-5 rounded-3xl bg-card border border-border">
      <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><Target className="size-4 text-violet-600" /> Confidence Calibration</h3>
      <div className="flex items-baseline gap-2">
        <div className="text-3xl font-bold tabular-nums">{cal.calibrationScore}</div>
        <div className="text-xs text-muted-foreground">/ 100 self-awareness</div>
      </div>
      <div className="mt-3 space-y-2">
        {cal.buckets.filter((b) => b.count > 0).map((b) => {
          const bar =
            b.level === "high" ? "bg-emerald-500" :
            b.level === "med" ? "bg-amber-500" :
            b.level === "low" ? "bg-rose-500" : "bg-slate-400";
          return (
            <div key={b.level}>
              <div className="flex justify-between text-xs">
                <span className="font-medium">{b.label}</span>
                <span className="text-muted-foreground tabular-nums">{b.correct}/{b.count} · {b.accuracy}%</span>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-0.5">
                <div className={`h-full ${bar}`} style={{ width: `${b.accuracy}%` }} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground mt-3">{cal.note}</p>
    </div>
  );
}


function WrongCard({ idx, w }: { idx: number; w: WrongQuestion }) {
  const [open, setOpen] = useState(false);
  const aiAction = (label: string) => async () => {
    const tId = toast.loading(`${label}…`);
    try {
      const { explainQuestion, solveDoubt } = await import("@/lib/ai.functions");
      let res: any;
      if (label === "Explain Simply" || label === "Step-by-Step" || label === "Hint" || label === "Teacher Mode") {
        res = await explainQuestion({ data: {
          question: w.question.prompt,
          studentAnswer: String(w.studentAnswer ?? ""),
          correctAnswer: String(w.correctAnswer ?? ""),
          style: label === "Explain Simply" ? "simple" : label === "Hint" ? "hint" : label === "Teacher Mode" ? "teacher" : "step",
        } });
      } else {
        res = await solveDoubt({ data: {
          question: `[${label}] ${w.question.prompt}\n\nCorrect: ${w.correctAnswer}\nMy answer: ${w.studentAnswer ?? "skipped"}`,
          mode: "step",
        } });
      }
      toast.dismiss(tId);
      toast.message(label, { description: String(res?.content ?? "").slice(0, 240) });
    } catch (e: any) {
      toast.dismiss(tId);
      toast.error(e?.message || `Failed: ${label}`);
    }
  };
  const placeholder = aiAction;


  return (
    <div className="rounded-2xl border border-border overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full text-left p-4 hover:bg-muted/30 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
            Q{idx} • {w.question.topic} • {w.question.difficulty} • −{w.marksLost} marks
          </div>
          <div className="font-medium text-sm line-clamp-2 mt-1">{w.question.prompt}</div>
        </div>
        <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-rose-100 text-rose-700 shrink-0">Wrong</span>
      </button>
      {open && (
        <div className="border-t border-border bg-muted/20 p-4 space-y-3 text-sm">
          <div className="grid sm:grid-cols-2 gap-2">
            <Field label="Your answer" value={w.studentAnswer || "—"} tone="rose" />
            <Field label="Correct" value={w.correctAnswer} tone="emerald" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { l: "Retry Question", i: RotateCcw },
              { l: "Similar Qs", i: Wand2 },
              { l: "Easier", i: ChevronRight },
              { l: "Harder", i: ChevronRight },
              { l: "Chapter Practice", i: BookOpen },
              { l: "Topic Practice", i: Target },
              { l: "Ask Raman", i: MessageSquare },
              { l: "Explain Simply", i: Lightbulb },
              { l: "Teacher Mode", i: GraduationCap },
              { l: "Hint", i: Sparkles },
              { l: "Step-by-Step", i: ListChecks },
              { l: "Visual Explanation", i: ImageIcon },
              { l: "Real-life Example", i: Compass },
            ].map((b) => {
              const Icon = b.i;
              return (
                <button key={b.l} onClick={placeholder(b.l)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-border hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950 flex items-center gap-1">
                  <Icon className="size-3" /> {b.l}
                </button>
              );
            })}
          </div>

          <div>
            <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1.5">One-click learning resources</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              <ResourceBtn to="/ai/notes" icon={FileText}    label="AI Notes" />
              <ResourceBtn to="/ai/flashcards-studio" icon={Layers} label="Flashcards" />
              <ResourceBtn to="/ai/mind-maps" icon={Network} label="Mind Map" />
              <ResourceBtn to="/ai/infographics" icon={ImageIcon} label="Infographic" />
              <ResourceBtn to="/ai/quiz-studio" icon={Wand2} label="AI Quiz" />
              <ResourceBtn to="/ai/study-planner" icon={Calendar} label="Study Plan" />
            </div>
          </div>

          <details className="text-xs">
            <summary className="cursor-pointer text-muted-foreground">Placeholder explanation</summary>
            <p className="mt-1 italic text-muted-foreground border-l-2 border-indigo-300 pl-3">{w.question.explanation}</p>
          </details>
        </div>
      )}
    </div>
  );
}

function ResourceBtn({ to, icon: Icon, label }: { to: string; icon: any; label: string }) {
  return (
    <Link to={to} className="px-2.5 py-2 rounded-lg text-[11px] font-semibold bg-card border border-border hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950 flex items-center gap-1.5">
      <Icon className="size-3 text-indigo-600" /> Generate {label}
    </Link>
  );
}

function Field({ label, value, tone }: { label: string; value: string; tone: "rose" | "emerald" }) {
  const cls = tone === "rose"
    ? "border-rose-200 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200"
    : "border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200";
  return (
    <div className={`p-2.5 rounded-lg border ${cls}`}>
      <div className="text-[10px] uppercase font-bold tracking-widest opacity-70">{label}</div>
      <div className="font-medium text-sm break-words">{value}</div>
    </div>
  );
}

function TopicCard({ title, rows, tone, icon: Icon }: { title: string; rows: { key: string; accuracy: number; total: number }[]; tone: "rose" | "emerald"; icon: any }) {
  const accent = tone === "rose" ? "text-rose-600" : "text-emerald-600";
  const bar = tone === "rose" ? "bg-rose-500" : "bg-emerald-500";
  return (
    <div className="p-5 rounded-3xl bg-card border border-border">
      <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><Icon className={`size-4 ${accent}`} /> {title}</h3>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No data.</p> : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.key}>
              <div className="flex justify-between text-sm">
                <span className="font-medium truncate">{r.key}</span>
                <span className="text-muted-foreground text-xs">{r.accuracy}% • {r.total}Q</span>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-1">
                <div className={`h-full ${bar} transition-all`} style={{ width: `${r.accuracy}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Metric({ icon: Icon, tint, label, value }: { icon: any; tint: string; label: string; value: any }) {
  return (
    <div className={`p-4 rounded-2xl text-white bg-gradient-to-br ${tint}`}>
      <Icon className="size-4 opacity-90" />
      <div className="text-2xl font-bold mt-2 tabular-nums">{value}</div>
      <div className="text-[11px] opacity-90">{label}</div>
    </div>
  );
}

/* ============================ MENTOR PANEL ============================ */

function MentorPanel({ tests, attempts }: { tests: MockTest[]; attempts: MockAttempt[] }) {
  const submitted = attempts.filter((a) => a.status === "submitted");
  const m = useMemo(() => mentorFor(tests, submitted), [tests, submitted]);

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 text-white">
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
            <Brain className="size-6" />
          </div>
          <div>
            <h3 className="font-heading font-bold text-lg">Your AI Exam Mentor</h3>
            <p className="text-xs opacity-90">Ongoing guidance — adapts after every mock test.</p>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <ListCard title="Strengths" icon={Trophy} tone="emerald" items={m.strengths} />
        <ListCard title="Weaknesses" icon={AlertCircle} tone="rose" items={m.weaknesses} />
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <SmallStat icon={TrendingUp} label="Most Improved Subject" value={m.mostImprovedSubject} />
        <SmallStat icon={AlertCircle} label="Hardest Chapter" value={m.hardestChapter} />
        <SmallStat icon={Clock} label="Suggested Daily Study" value={`${m.suggestedDailyMinutes} min`} />
        <SmallStat icon={ListChecks} label="Revision Order" value={m.revisionOrder.slice(0, 2).join(" → ") || "—"} />
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <RecCard icon={GraduationCap} to="/ai/mock-tests" label="Next Mock Test" body={m.recommended.nextMock} />
        <RecCard icon={Wand2} to="/ai/quiz-studio" label="Practice Questions" body={m.recommended.practiceQuestions} />
        <RecCard icon={Layers} to="/ai/flashcards-studio" label="Flashcards" body={m.recommended.flashcards} />
        <RecCard icon={FileText} to="/ai/notes" label="Notes" body={m.recommended.notes} />
      </div>
    </div>
  );
}

function ListCard({ title, icon: Icon, tone, items }: { title: string; icon: any; tone: "emerald" | "rose"; items: string[] }) {
  const c = tone === "emerald" ? "text-emerald-600" : "text-rose-600";
  return (
    <div className="p-5 rounded-3xl bg-card border border-border">
      <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><Icon className={`size-4 ${c}`} /> {title}</h3>
      <ul className="space-y-1.5 text-sm">
        {items.map((s, i) => <li key={i} className="flex items-center gap-2"><ChevronRight className="size-3 text-muted-foreground" />{s}</li>)}
      </ul>
    </div>
  );
}

function SmallStat({ icon: Icon, label, value }: { icon: any; label: string; value: any }) {
  return (
    <div className="p-4 rounded-2xl bg-card border border-border">
      <Icon className="size-4 text-indigo-600" />
      <div className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground mt-2">{label}</div>
      <div className="font-bold text-sm mt-0.5 truncate">{value}</div>
    </div>
  );
}

function RecCard({ icon: Icon, to, label, body }: { icon: any; to: string; label: string; body: string }) {
  return (
    <Link to={to} className="p-4 rounded-2xl bg-card border border-border hover:border-indigo-300 hover:shadow-md transition group">
      <Icon className="size-5 text-indigo-600" />
      <div className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground mt-2">{label}</div>
      <div className="font-semibold text-sm mt-0.5 line-clamp-2">{body}</div>
      <div className="text-[11px] text-indigo-600 mt-2 flex items-center gap-1">Open <ChevronRight className="size-3 group-hover:translate-x-0.5 transition" /></div>
    </Link>
  );
}

/* ============================ REVISION PANEL ============================ */

function RevisionPanel({ weak }: { weak: string[] }) {
  const [span, setSpan] = useState<3 | 7 | 15 | 30>(7);
  const plan = useMemo(() => revisionPlan(span, weak), [span, weak]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold">Personalized Revision Plan</h2>
          <p className="text-sm text-muted-foreground">Placeholder — built around your weakest topics.</p>
        </div>
        <div className="flex gap-1 p-1 bg-muted rounded-xl">
          {[3, 7, 15, 30].map((s) => (
            <button key={s} onClick={() => setSpan(s as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${span === s ? "bg-card shadow text-foreground" : "text-muted-foreground"}`}>
              {s}-Day
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {plan.days.map((d) => (
          <div key={d.day} className="p-4 rounded-2xl bg-card border border-border">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Day {d.day}</div>
                <div className="font-semibold text-sm">{d.date}</div>
              </div>
              {d.mock && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Mock</span>}
            </div>
            <ul className="mt-3 text-xs space-y-1">
              {d.goals.map((g) => <li key={g} className="flex items-start gap-1.5"><span className="size-1.5 mt-1 bg-indigo-600 rounded-full shrink-0" />{g}</li>)}
            </ul>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
              <span className="px-1.5 py-0.5 rounded bg-muted">{d.flashcards} cards</span>
              <span className="px-1.5 py-0.5 rounded bg-muted">{d.quizzes} quiz</span>
              <span className="px-1.5 py-0.5 rounded bg-muted">{d.hours}h</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ======================== WEAK TOPIC DASHBOARD ======================== */

function WeakDashboard({ tests, attempts }: { tests: MockTest[]; attempts: MockAttempt[] }) {
  const [subjectF, setSubjectF] = useState("");
  const [diffF, setDiffF] = useState("");

  const data = useMemo(() => {
    const subj = new Map<string, { c: number; t: number }>();
    const chap = new Map<string, { c: number; t: number }>();
    const concept = new Map<string, number>();
    for (const a of attempts.filter((x) => x.status === "submitted")) {
      const test = tests.find((t) => t.id === a.testId);
      if (!test) continue;
      for (const q of test.questions) {
        if (subjectF && q.subject !== subjectF) continue;
        if (diffF && q.difficulty !== diffF) continue;
        const ans = a.answers[q.id];
        const stu = ans?.selected !== undefined ? (Array.isArray(ans.selected) ? ans.selected.join("|") : String(ans.selected)) : ans?.text || "";
        const corr = Array.isArray(q.answer) ? q.answer.join("|") : String(q.answer);
        const ok = stu.trim().toLowerCase() === corr.trim().toLowerCase();
        const sub = q.subject || "General";
        const ch = q.chapter || q.topic || "—";
        const s = subj.get(sub) || { c: 0, t: 0 }; s.t++; if (ok) s.c++; subj.set(sub, s);
        const cc = chap.get(ch) || { c: 0, t: 0 }; cc.t++; if (ok) cc.c++; chap.set(ch, cc);
        if (!ok) concept.set(q.topic || sub, (concept.get(q.topic || sub) || 0) + 1);
      }
    }
    const toRows = (m: Map<string, { c: number; t: number }>) =>
      Array.from(m.entries()).map(([k, v]) => ({ key: k, accuracy: v.t ? Math.round((v.c / v.t) * 100) : 0, total: v.t }));
    return {
      chapters: toRows(chap).sort((a, b) => a.accuracy - b.accuracy).slice(0, 6),
      subjects: toRows(subj).sort((a, b) => a.accuracy - b.accuracy),
      concepts: Array.from(concept.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6),
    };
  }, [tests, attempts, subjectF, diffF]);

  const allSubjects = Array.from(new Set(tests.flatMap((t) => t.questions.map((q) => q.subject || "General"))));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-heading text-xl font-bold flex-1">Weak Topic Dashboard</h2>
        <select value={subjectF} onChange={(e) => setSubjectF(e.target.value)} className="px-3 py-1.5 rounded-lg border border-border bg-card text-sm">
          <option value="">All subjects</option>
          {allSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={diffF} onChange={(e) => setDiffF(e.target.value)} className="px-3 py-1.5 rounded-lg border border-border bg-card text-sm">
          <option value="">All difficulties</option>
          <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
        </select>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <TopicCard title="Weakest Chapters" rows={data.chapters} tone="rose" icon={AlertCircle} />
        <TopicCard title="Subjects" rows={data.subjects} tone="emerald" icon={Trophy} />
        <div className="p-5 rounded-3xl bg-card border border-border">
          <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><Brain className="size-4 text-violet-600" /> Most Missed Concepts</h3>
          {data.concepts.length === 0 ? <p className="text-sm text-muted-foreground">No data yet.</p> : (
            <ul className="space-y-2 text-sm">
              {data.concepts.map(([k, n]) => (
                <li key={k} className="flex justify-between"><span className="truncate font-medium">{k}</span><span className="text-rose-600 font-bold">×{n}</span></li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="p-5 rounded-3xl bg-gradient-to-br from-violet-50 to-fuchsia-50 dark:from-violet-950 dark:to-fuchsia-950 border border-violet-100 dark:border-violet-900">
        <h3 className="font-heading font-bold mb-2 flex items-center gap-2"><TrendingUp className="size-4 text-violet-600" /> Confidence Trend</h3>
        <p className="text-xs text-muted-foreground">Placeholder — once 5+ attempts are logged, a confidence sparkline will appear here.</p>
      </div>
    </div>
  );
}

/* ============================ PREDICTION PANEL ============================ */

function PredictionPanel({ tests, attempts }: { tests: MockTest[]; attempts: MockAttempt[] }) {
  const submitted = attempts.filter((a) => a.status === "submitted");
  const p = useMemo(() => predictionsFor(tests, submitted), [tests, submitted]);
  const r = useMemo(() => recommendationsFor(tests, submitted), [tests, submitted]);

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-3xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="text-xs opacity-90 font-semibold">AI Prediction (Placeholder)</div>
            <h3 className="font-heading text-2xl font-bold">Exam Readiness {p.readiness}%</h3>
            <p className="text-sm opacity-90 mt-1">Predicted next mock score: <span className="font-bold">{p.predictedScoreLow}–{p.predictedScoreHigh}</span></p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold">{p.confidence}%</div>
            <div className="text-[10px] uppercase opacity-90">Confidence</div>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Metric icon={TrendingUp} tint="from-emerald-500 to-teal-600" label="Est. Improvement" value={`+${p.estimatedImprovement}%`} />
        <Metric icon={ListChecks} tint="from-indigo-500 to-violet-600" label="Revision Done" value={`${p.revisionCompletion}%`} />
        <Metric icon={Flame}      tint="from-orange-500 to-rose-600" label="Consistency" value={`${p.consistency}%`} />
        <Metric icon={Trophy}     tint="from-amber-500 to-yellow-500" label="Attempts" value={submitted.length} />
      </div>

      <div>
        <h3 className="font-heading font-bold mb-3 flex items-center gap-2"><Sparkles className="size-4 text-indigo-600" /> Smart Recommendations</h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <RecCard icon={GraduationCap} to="/ai/mock-tests" label="Next Mock"     body={r.nextMock} />
          <RecCard icon={BookOpen}      to="/ai/notes"      label="Next Chapter"  body={r.nextChapter} />
          <RecCard icon={FileText}      to="/ai/notes"      label="Notes"         body={r.notes} />
          <RecCard icon={Layers}        to="/ai/flashcards-studio" label="Flashcards"  body={r.flashcards} />
          <RecCard icon={Network}       to="/ai/mind-maps"  label="Mind Map"      body={r.mindMap} />
          <RecCard icon={ImageIcon}     to="/ai/infographics" label="Infographic" body={r.infographic} />
          <RecCard icon={Wand2}         to="/ai/quiz-studio" label="Quiz"         body={r.quiz} />
          <RecCard icon={Clock}         to="/ai/study-planner" label="Study Session" body={r.studySession} />
        </div>
      </div>
    </div>
  );
}

/* ============================ TIMELINE PANEL ============================ */

function TimelinePanel({ tests, attempts }: { tests: MockTest[]; attempts: MockAttempt[] }) {
  const submitted = attempts.filter((a) => a.status === "submitted").sort((a, b) => (a.submittedAt || 0) - (b.submittedAt || 0));
  const totalSec = submitted.reduce((s, a) => s + (a.durationUsedSec || 0), 0);
  const days = new Set(submitted.map((a) => new Date(a.submittedAt || a.startedAt).toISOString().slice(0, 10)));

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Metric icon={GraduationCap} tint="from-indigo-500 to-violet-600" label="Mocks Taken" value={submitted.length} />
        <Metric icon={Clock}         tint="from-emerald-500 to-teal-600" label="Study Time" value={`${Math.round(totalSec / 3600)}h`} />
        <Metric icon={Flame}         tint="from-orange-500 to-rose-600" label="Active Days" value={days.size} />
        <Metric icon={Award}         tint="from-amber-500 to-yellow-500" label="Best Accuracy" value={`${submitted.reduce((m, a) => Math.max(m, a.accuracy || 0), 0)}%`} />
      </div>

      <div className="p-5 rounded-3xl bg-card border border-border">
        <h3 className="font-heading font-bold mb-4 flex items-center gap-2"><Activity className="size-4 text-indigo-600" /> Learning Timeline</h3>
        {submitted.length === 0 ? (
          <p className="text-sm text-muted-foreground">No attempts yet. Your improvement trail will appear here.</p>
        ) : (
          <ol className="relative border-l-2 border-indigo-200 dark:border-indigo-900 pl-5 space-y-4">
            {submitted.map((a) => {
              const test = tests.find((t) => t.id === a.testId);
              return (
                <li key={a.id} className="relative">
                  <span className="absolute -left-[26px] size-3 rounded-full bg-indigo-600 ring-4 ring-indigo-100 dark:ring-indigo-950" />
                  <div className="text-xs text-muted-foreground">{new Date(a.submittedAt || a.startedAt).toLocaleString()}</div>
                  <div className="font-semibold">{test?.title || "Mock Test"}</div>
                  <div className="text-xs flex flex-wrap gap-2 mt-1">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">{a.accuracy}% accuracy</span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">{a.score}/{a.maxScore} marks</span>
                    <span className="px-2 py-0.5 rounded-full bg-muted">{Math.round((a.durationUsedSec || 0) / 60)} min</span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <Link to="/gamification" className="p-4 rounded-2xl bg-card border border-border hover:border-indigo-300 flex items-center gap-3">
          <Award className="size-5 text-amber-500" />
          <div><div className="font-semibold text-sm">XP & Achievements</div><div className="text-xs text-muted-foreground">Open hub</div></div>
        </Link>
        <Link to="/certificates" className="p-4 rounded-2xl bg-card border border-border hover:border-indigo-300 flex items-center gap-3">
          <Trophy className="size-5 text-indigo-600" />
          <div><div className="font-semibold text-sm">Certificates</div><div className="text-xs text-muted-foreground">View earned</div></div>
        </Link>
        <Link to="/bookmarks" className="p-4 rounded-2xl bg-card border border-border hover:border-indigo-300 flex items-center gap-3">
          <Bookmark className="size-5 text-fuchsia-600" />
          <div><div className="font-semibold text-sm">Bookmarks</div><div className="text-xs text-muted-foreground">Saved questions</div></div>
        </Link>
      </div>
    </div>
  );
}
