import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  Trophy, Brain, Target, Repeat as RepeatIcon, Sparkles, TrendingUp, TrendingDown,
  AlertTriangle, CheckCircle2, Clock, MessageCircle, Layers, Wand2, FileText,
  ArrowRight, Flame, GraduationCap, Compass,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { StudyHub } from "@/lib/study-hubs";
import type { TopicWorkspace } from "@/lib/study-hub";
import { readCachedExplore } from "@/lib/study-hub-content";

type Props = { hub: StudyHub; slug: string; data: TopicWorkspace };

type MasteryBreakdown = {
  overall: number;      // 0..1
  understanding: number;
  application: number;
  retention: number;
  confidence: number;
  consistency: number;
  revisionReadiness: number;
  examReadiness: number;
};

function clamp01(n: number) { return Math.max(0, Math.min(1, n)); }

function computeMastery(data: TopicWorkspace, hub: StudyHub, hasExplore: boolean): MasteryBreakdown {
  const t = data.topic;
  const attempts = data.attempts.filter((a) => a.status === "completed");
  const accs = attempts.map((a) => a.accuracy ?? 0);
  const avgAcc = accs.length ? accs.reduce((a, b) => a + b, 0) / accs.length : 0;

  // Recent-weighted accuracy (retention proxy)
  const recent = accs.slice(0, 5);
  const recentAcc = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : avgAcc;

  // Trend: recent - older
  const older = accs.slice(5, 15);
  const olderAcc = older.length ? older.reduce((a, b) => a + b, 0) / older.length : avgAcc;

  // Signals
  const understanding = clamp01(
    (hasExplore ? 0.25 : 0) +
    (data.notes.length > 0 ? 0.35 : 0) +
    Math.min(0.4, avgAcc * 0.4)
  );
  const application = clamp01(
    Math.min(0.5, attempts.length / 6 * 0.5) + avgAcc * 0.5
  );
  const retention = clamp01(
    recentAcc * 0.7 + (data.mindMaps.length > 0 || data.decks.length > 0 ? 0.15 : 0) +
    Math.max(0, 0.15 - t.mistakes * 0.02)
  );
  const confidence = clamp01(0.5 + (recentAcc - olderAcc) * 0.8 + (attempts.length >= 3 ? 0.1 : -0.1));
  const consistency = clamp01(Math.min(1, attempts.length / 8));
  const revisionReadiness = clamp01(
    (data.decks.length > 0 ? 0.4 : 0) + (data.mindMaps.length > 0 ? 0.3 : 0) + (data.notes.length > 0 ? 0.3 : 0)
  );
  const examReadiness = clamp01(
    understanding * 0.25 + application * 0.35 + retention * 0.25 + revisionReadiness * 0.15
  );
  const overall = clamp01(
    understanding * 0.25 + application * 0.3 + retention * 0.2 +
    confidence * 0.1 + consistency * 0.1 + revisionReadiness * 0.05
  );
  return { overall, understanding, application, retention, confidence, consistency, revisionReadiness, examReadiness };
}

function milestone(pct: number): { label: string; message: string } | null {
  if (pct >= 100) return { label: "Mastered", message: "You've mastered this chapter. Trust it — and keep it warm with quick revision." };
  if (pct >= 90) return { label: "90% — Exam-ready", message: "You're exam-ready. Focus on precision and speed now." };
  if (pct >= 75) return { label: "75% — Strong grasp", message: "Strong grasp. A few targeted attempts will close the gap." };
  if (pct >= 50) return { label: "Halfway there", message: "Halfway there. Keep practicing to convert understanding into recall." };
  if (pct >= 25) return { label: "Warming up", message: "Foundations forming. Spend more time in Learn and Discuss." };
  return null;
}

function Ring({ value, size = 96, label, sublabel }: { value: number; size?: number; label: string; sublabel?: string }) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.round(value * 100);
  const dash = c * value;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="stroke-muted" fill="none" />
          <circle
            cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke}
            className="stroke-primary transition-[stroke-dashoffset] duration-700"
            fill="none" strokeLinecap="round"
            strokeDasharray={`${dash} ${c - dash}`}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-2xl font-semibold tabular-nums">{pct}<span className="text-sm text-muted-foreground">%</span></div>
        </div>
      </div>
      <div className="text-center">
        <div className="text-sm font-medium">{label}</div>
        {sublabel && <div className="text-[11px] text-muted-foreground">{sublabel}</div>}
      </div>
    </div>
  );
}

function Bar({ label, value, hint, icon: Icon }: { label: string; value: number; hint?: string; icon: any }) {
  const pct = Math.round(value * 100);
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Icon className="w-4 h-4 text-muted-foreground" />
          {label}
        </div>
        <div className="text-sm tabular-nums text-muted-foreground">{pct}%</div>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div className="h-full bg-primary transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

type Rec = { title: string; blurb: string; to: string; search?: Record<string, any>; icon: any; priority: number };

function buildRecs(data: TopicWorkspace, hub: StudyHub, m: MasteryBreakdown, hasExplore: boolean): Rec[] {
  const topic = hub.title;
  const recs: Rec[] = [];

  if (!hasExplore) recs.push({
    priority: 90, icon: Compass, title: "Start with Explore",
    blurb: "Get the big picture and roadmap before diving deeper.",
    to: "/study-hub/$topic", search: { stage: "explore" },
  });
  if (data.notes.length === 0) recs.push({
    priority: 85, icon: GraduationCap, title: "Build your notes",
    blurb: "Open Learn and generate structured notes with Raman.",
    to: "/study-hub/$topic", search: { stage: "learn" },
  });
  if (data.topic.mistakes > 0) recs.push({
    priority: 95, icon: AlertTriangle,
    title: `Fix ${data.topic.mistakes} pending mistake${data.topic.mistakes === 1 ? "" : "s"}`,
    blurb: "Re-attempt what you got wrong — the highest-yield practice.",
    to: "/mistake-book",
  });
  if (m.application < 0.6 && data.topic.attempts < 3) recs.push({
    priority: 80, icon: Wand2, title: "Practice more questions",
    blurb: "Application is low. Run a 10-question adaptive set in Apply.",
    to: "/study-hub/$topic", search: { stage: "apply" },
  });
  if (m.retention < 0.6 && data.decks.length === 0) recs.push({
    priority: 70, icon: Layers, title: "Create flashcards for retention",
    blurb: "Spaced repetition will lock this into long-term memory.",
    to: "/ai/flashcards-studio", search: { topic },
  });
  if (m.confidence < 0.5 && data.notes.length > 0) recs.push({
    priority: 65, icon: MessageCircle, title: "Ask Raman to re-explain",
    blurb: "Confidence is dipping. Talk through the sticky bits.",
    to: "/study-hub/$topic", search: { stage: "discuss" },
  });
  if (m.revisionReadiness < 0.6 && data.mindMaps.length === 0) recs.push({
    priority: 55, icon: RepeatIcon, title: "Generate a mind map",
    blurb: "A one-glance overview to power fast revision.",
    to: "/ai/mind-maps", search: { topic },
  });
  if (m.overall >= 0.75) recs.push({
    priority: 50, icon: RepeatIcon, title: "Move to Revise",
    blurb: "You're strong here. Lock it in with spaced revision.",
    to: "/study-hub/$topic", search: { stage: "revise" },
  });

  return recs.sort((a, b) => b.priority - a.priority).slice(0, 5);
}

type TimelineEvent = { at: string; icon: any; label: string; sub?: string };

function buildTimeline(data: TopicWorkspace, hub: StudyHub, hasExplore: boolean): TimelineEvent[] {
  const evs: TimelineEvent[] = [];
  evs.push({ at: new Date(hub.createdAt).toISOString(), icon: Sparkles, label: "Study Hub created", sub: hub.title });
  if (hasExplore) evs.push({ at: new Date(hub.createdAt + 60_000).toISOString(), icon: Compass, label: "Explore completed" });
  data.notes.slice(0, 5).forEach((n) => n.updated_at && evs.push({ at: n.updated_at, icon: FileText, label: `Note updated`, sub: n.title }));
  data.decks.slice(0, 5).forEach((d) => d.updated_at && evs.push({ at: d.updated_at, icon: Layers, label: `Deck updated`, sub: d.title }));
  data.attempts.slice(0, 8).forEach((a) => a.completed_at && evs.push({
    at: a.completed_at, icon: Wand2,
    label: `Quiz attempt`, sub: a.accuracy != null ? `Accuracy ${Math.round(a.accuracy * 100)}%` : undefined,
  }));
  return evs.filter((e) => e.at).sort((a, b) => (b.at > a.at ? 1 : -1)).slice(0, 10);
}

export function MasterStage({ hub, slug, data }: Props) {
  const hasExplore = useMemo(() => !!readCachedExplore(hub.id), [hub.id]);
  const m = useMemo(() => computeMastery(data, hub, hasExplore), [data, hub, hasExplore]);
  const recs = useMemo(() => buildRecs(data, hub, m, hasExplore), [data, hub, m, hasExplore]);
  const timeline = useMemo(() => buildTimeline(data, hub, hasExplore), [data, hub, hasExplore]);
  const overallPct = Math.round(m.overall * 100);
  const stone = milestone(overallPct);

  const attempts = data.attempts.filter((a) => a.status === "completed");
  const recentAcc = attempts.slice(0, 5).map((a) => a.accuracy ?? 0);
  const olderAcc = attempts.slice(5, 15).map((a) => a.accuracy ?? 0);
  const avg = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  const trend = avg(recentAcc) - avg(olderAcc);
  const trendUp = trend > 0.05;
  const trendDown = trend < -0.05;

  // Strengths & weaknesses derived from mastery breakdown
  const dims = [
    { key: "Understanding", v: m.understanding },
    { key: "Application", v: m.application },
    { key: "Retention", v: m.retention },
    { key: "Consistency", v: m.consistency },
    { key: "Confidence", v: m.confidence },
    { key: "Revision readiness", v: m.revisionReadiness },
  ].sort((a, b) => b.v - a.v);
  const strong = dims.filter((d) => d.v >= 0.7).slice(0, 3);
  const weak = dims.filter((d) => d.v < 0.55).slice(-3).reverse();

  // Predictive
  const predictedQuizPct = Math.round(clamp01(m.application * 0.6 + m.retention * 0.4) * 100);
  const remainingMinutes = Math.max(0, Math.round((1 - m.overall) * 90));

  return (
    <div className="space-y-8">
      {/* Header hero */}
      <div className="rounded-3xl border border-border/60 bg-gradient-to-b from-primary/5 to-transparent p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-center gap-6">
          <Ring value={m.overall} size={120} label="Overall mastery" sublabel={stone?.label ?? "Keep going"} />
          <div className="flex-1">
            <div className="text-[11px] uppercase tracking-widest font-bold text-primary flex items-center gap-2">
              <Trophy className="w-3.5 h-3.5" /> Master
            </div>
            <h2 className="mt-1 text-2xl md:text-3xl font-semibold tracking-tight">How close are you to mastering {hub.title}?</h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
              {stone?.message ?? "Every stage you complete strengthens a different dimension of mastery. Focus on the recommendations below."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {trendUp && (
                <Badge variant="secondary" className="gap-1"><TrendingUp className="w-3 h-3" />Improving</Badge>
              )}
              {trendDown && (
                <Badge variant="secondary" className="gap-1"><TrendingDown className="w-3 h-3" />Slipping — revise soon</Badge>
              )}
              {attempts.length >= 3 && <Badge variant="secondary" className="gap-1"><Flame className="w-3 h-3" />{attempts.length} attempts</Badge>}
              {data.topic.mistakes > 0 && <Badge variant="secondary" className="gap-1"><AlertTriangle className="w-3 h-3" />{data.topic.mistakes} to fix</Badge>}
            </div>
          </div>
        </div>
      </div>

      {/* Dimension rings */}
      <section>
        <div className="mb-3 text-sm font-medium text-muted-foreground">Mastery breakdown</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="p-4 flex justify-center"><Ring value={m.understanding} label="Understanding" /></Card>
          <Card className="p-4 flex justify-center"><Ring value={m.application} label="Application" /></Card>
          <Card className="p-4 flex justify-center"><Ring value={m.retention} label="Retention" /></Card>
          <Card className="p-4 flex justify-center"><Ring value={m.examReadiness} label="Exam readiness" /></Card>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <Bar icon={Brain} label="Confidence" value={m.confidence} hint="Based on your recent accuracy trend." />
          <Bar icon={Target} label="Practice consistency" value={m.consistency} hint="How often you've practiced this chapter." />
          <Bar icon={RepeatIcon} label="Revision readiness" value={m.revisionReadiness} hint="Notes, decks and maps you can revise from." />
        </div>
      </section>

      {/* Strengths & Weaknesses */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-medium mb-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" /> What you're strong at
          </div>
          {strong.length === 0 ? (
            <p className="text-sm text-muted-foreground">Complete a few more stages to reveal your strengths.</p>
          ) : (
            <ul className="space-y-2">
              {strong.map((d) => (
                <li key={d.key} className="flex items-center justify-between text-sm">
                  <span>{d.key}</span>
                  <Badge variant="secondary">{Math.round(d.v * 100)}%</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-medium mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-500" /> Where to focus next
          </div>
          {weak.length === 0 ? (
            <p className="text-sm text-muted-foreground">No weak areas detected — nice work.</p>
          ) : (
            <ul className="space-y-2">
              {weak.map((d) => (
                <li key={d.key} className="flex items-center justify-between text-sm">
                  <span>{d.key}</span>
                  <Badge variant="outline">{Math.round(d.v * 100)}%</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {/* Recommendations */}
      <section>
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Sparkles className="w-4 h-4 text-primary" /> Raman recommends
        </div>
        {recs.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground">You're on track. Keep revising periodically.</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recs.map((r) => {
              const Icon = r.icon;
              const isHub = r.to.startsWith("/study-hub/$topic");
              return (
                <Card key={r.title} className="p-4 hover:border-primary/40 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm">{r.title}</div>
                      <p className="text-xs text-muted-foreground mt-0.5">{r.blurb}</p>
                      <div className="mt-3">
                        {isHub ? (
                          <Link to="/study-hub/$topic" params={{ topic: slug }} search={r.search as any}>
                            <Button size="sm" variant="secondary">Open<ArrowRight className="w-3.5 h-3.5 ml-1.5" /></Button>
                          </Link>
                        ) : (
                          <Link to={r.to} search={r.search as any}>
                            <Button size="sm" variant="secondary">Open<ArrowRight className="w-3.5 h-3.5 ml-1.5" /></Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Predictive + Timeline */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 md:col-span-1">
          <div className="text-sm font-medium mb-3 flex items-center gap-2"><Target className="w-4 h-4" /> Predictive insights</div>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Expected quiz score</span>
              <span className="font-medium tabular-nums">~{predictedQuizPct}%</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Exam readiness</span>
              <span className="font-medium tabular-nums">{Math.round(m.examReadiness * 100)}%</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Suggested time left</span>
              <span className="font-medium tabular-nums flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{remainingMinutes}m</span>
            </li>
          </ul>
          <p className="mt-4 text-[11px] text-muted-foreground">Estimates, not guarantees — they refine as you practice.</p>
        </Card>

        <Card className="p-5 md:col-span-2">
          <div className="text-sm font-medium mb-3 flex items-center gap-2"><Clock className="w-4 h-4" /> Learning timeline</div>
          {timeline.length === 0 ? (
            <p className="text-sm text-muted-foreground">Your journey through this chapter will appear here.</p>
          ) : (
            <ol className="relative border-l border-border/60 pl-4 space-y-3">
              {timeline.map((e, i) => {
                const Icon = e.icon;
                return (
                  <li key={i} className="relative">
                    <span className="absolute -left-[22px] top-1 grid size-4 place-items-center rounded-full bg-background border border-border">
                      <Icon className="w-2.5 h-2.5 text-muted-foreground" />
                    </span>
                    <div className="text-sm">{e.label}{e.sub ? <span className="text-muted-foreground"> — {e.sub}</span> : null}</div>
                    <div className="text-[11px] text-muted-foreground">{new Date(e.at).toLocaleString()}</div>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      </section>

      {/* Continue */}
      <div className="rounded-2xl border border-border/60 bg-card/60 p-5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div>
          <div className="text-sm font-medium">Ready to lock this knowledge into long-term memory?</div>
          <div className="text-xs text-muted-foreground">Revise moves you into spaced review, mind maps and quick recall.</div>
        </div>
        <Link to="/study-hub/$topic" params={{ topic: slug }} search={{ stage: "revise" }}>
          <Button>Continue to Revise<ArrowRight className="w-4 h-4 ml-2" /></Button>
        </Link>
      </div>
    </div>
  );
}
