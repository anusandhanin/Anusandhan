import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import {
  Repeat as RepeatIcon, Sparkles, Loader2, ArrowRight, Layers, Network,
  FileText, Timer, Brain, Lightbulb, AlertTriangle, Home, Library,
  RefreshCw, Zap,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { StudyHub } from "@/lib/study-hubs";
import type { TopicWorkspace } from "@/lib/study-hub";
import { generateNotes } from "@/lib/ai.functions";

type Props = { hub: StudyHub; slug: string; data: TopicWorkspace };

type CachedDoc = { content: string; generatedAt: number; mode?: string };
type RevisionCache = {
  onePager?: CachedDoc;
  memory?: CachedDoc;
  rapid?: CachedDoc;
};

const CACHE_PREFIX = "anusandhan.revise.v1.";
function readCache(hubId: string): RevisionCache {
  if (typeof localStorage === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(CACHE_PREFIX + hubId) ?? "{}"); } catch { return {}; }
}
function writeCache(hubId: string, patch: Partial<RevisionCache>) {
  if (typeof localStorage === "undefined") return;
  const next = { ...readCache(hubId), ...patch };
  localStorage.setItem(CACHE_PREFIX + hubId, JSON.stringify(next));
}

const PROGRESS_KEY = "anusandhan.revise.progress.v1.";
type Progress = { sessions: number; lastAt: number | null; concepts: string[] };
function readProgress(hubId: string): Progress {
  if (typeof localStorage === "undefined") return { sessions: 0, lastAt: null, concepts: [] };
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY + hubId) ?? "") as Progress;
  } catch { return { sessions: 0, lastAt: null, concepts: [] }; }
}
function bumpProgress(hubId: string) {
  const cur = readProgress(hubId);
  const next: Progress = { ...cur, sessions: cur.sessions + 1, lastAt: Date.now() };
  localStorage.setItem(PROGRESS_KEY + hubId, JSON.stringify(next));
  return next;
}

// Derive personalized signals from Study Hub data.
function deriveSignals(data: TopicWorkspace) {
  const attempts = data.attempts.filter((a) => a.status === "completed");
  const accs = attempts.map((a) => a.accuracy ?? 0);
  const avgAcc = accs.length ? accs.reduce((a, b) => a + b, 0) / accs.length : 0;
  const weak = avgAcc < 0.6;
  const mistakeChapters = Array.from(new Set(
    data.mistakes.map((m) => m.chapter || m.subject).filter(Boolean) as string[]
  )).slice(0, 5);
  return {
    avgAcc,
    weak,
    mistakeCount: data.mistakes.length,
    mistakeChapters,
    attempts: attempts.length,
    notes: data.notes.length,
    decks: data.decks.length,
    mindMaps: data.mindMaps.length,
  };
}

function buildContextBlock(hub: StudyHub, data: TopicWorkspace): string {
  const s = deriveSignals(data);
  return [
    `Chapter: ${hub.title}`,
    hub.subject ? `Subject: ${hub.subject}` : "",
    hub.exam ? `Exam: ${hub.exam}` : "",
    hub.difficulty ? `Difficulty: ${hub.difficulty}` : "",
    `Student signals — attempts:${s.attempts}, avg accuracy:${Math.round(s.avgAcc * 100)}%, mistakes:${s.mistakeCount}, notes:${s.notes}, decks:${s.decks}`,
    s.mistakeChapters.length ? `Weak areas: ${s.mistakeChapters.join(", ")}` : "",
  ].filter(Boolean).join("\n");
}

const RAPID_MODES = [
  { key: "2min",  label: "2 minutes",           blurb: "Only the essentials — 6-8 bullets.",  minutes: 2 },
  { key: "5min",  label: "5 minutes",           blurb: "Core ideas + must-know formulas.",     minutes: 5 },
  { key: "10min", label: "10 minutes",          blurb: "Focused sweep across the chapter.",    minutes: 10 },
  { key: "night", label: "Last night before exam", blurb: "High-yield cheatsheet only.",       minutes: 15 },
] as const;
type RapidKey = (typeof RAPID_MODES)[number]["key"];

export function RevisionStage({ hub, slug, data }: Props) {
  const [cache, setCache] = useState<RevisionCache>(() => readCache(hub.id));
  const [progress, setProgress] = useState<Progress>(() => readProgress(hub.id));
  const [activeRapid, setActiveRapid] = useState<RapidKey>("5min");
  const signals = useMemo(() => deriveSignals(data), [data]);

  const context = useMemo(() => buildContextBlock(hub, data), [hub, data]);

  const onePagerMut = useMutation({
    mutationFn: async () => {
      const prompt = [
        "Write a single-page revision sheet for a student who has already studied this chapter.",
        "Make it feel personal — reference their weak areas if listed.",
        "",
        context,
        "",
        "Output markdown with EXACTLY these H2 sections:",
        "## Chapter Summary",
        "## Must-Know Definitions",
        "## Key Formulas",
        "## Common Pitfalls",
        "## Exam Tips",
        "",
        "Be concise. Bullets, tight prose. This is a last-mile revision sheet — no fluff.",
      ].join("\n");
      const r = (await generateNotes({ data: { topic: prompt, format: "detailed" } })) as { content?: string };
      const doc: CachedDoc = { content: (r?.content ?? "").trim(), generatedAt: Date.now() };
      writeCache(hub.id, { onePager: doc });
      setCache((c) => ({ ...c, onePager: doc }));
      setProgress(bumpProgress(hub.id));
      return doc;
    },
    onError: (e: any) => toast.error(e?.message ?? "Couldn't generate revision sheet."),
  });

  const memoryMut = useMutation({
    mutationFn: async () => {
      const prompt = [
        "Create memory aids for a student revising this chapter. Only include tricks that genuinely help — never invented filler.",
        context,
        "",
        "Output markdown with these H2 sections (omit any that don't apply):",
        "## Mnemonics",
        "## Acronyms",
        "## Analogies",
        "## Visual Cues",
        "Under each, use bullets. Keep each item short — one line for the trick, one line for what it maps to.",
      ].join("\n");
      const r = (await generateNotes({ data: { topic: prompt, format: "detailed" } })) as { content?: string };
      const doc: CachedDoc = { content: (r?.content ?? "").trim(), generatedAt: Date.now() };
      writeCache(hub.id, { memory: doc });
      setCache((c) => ({ ...c, memory: doc }));
      setProgress(bumpProgress(hub.id));
      return doc;
    },
    onError: (e: any) => toast.error(e?.message ?? "Couldn't generate memory tricks."),
  });

  const rapidMut = useMutation({
    mutationFn: async (mode: RapidKey) => {
      const meta = RAPID_MODES.find((m) => m.key === mode)!;
      const prompt = [
        `Create a ${meta.label.toLowerCase()} rapid revision for this chapter.`,
        `Target reading time: ${meta.minutes} minutes.`,
        mode === "night" ? "Assume the exam is tomorrow morning — pick only the highest-yield items." : "",
        context,
        "",
        "Output tight markdown: a short intro line, then bullets grouped under 3-5 H3 headings.",
        "No preamble like 'Sure, here is...'. Start directly with the content.",
      ].filter(Boolean).join("\n");
      const r = (await generateNotes({ data: { topic: prompt, format: "detailed" } })) as { content?: string };
      const doc: CachedDoc = { content: (r?.content ?? "").trim(), generatedAt: Date.now(), mode };
      writeCache(hub.id, { rapid: doc });
      setCache((c) => ({ ...c, rapid: doc }));
      setProgress(bumpProgress(hub.id));
      return doc;
    },
    onError: (e: any) => toast.error(e?.message ?? "Couldn't generate rapid revision."),
  });

  // AI coaching lines derived from actual data
  const coaching = useMemo(() => {
    const tips: string[] = [];
    if (signals.mistakeCount > 0) tips.push(`You have ${signals.mistakeCount} unresolved mistake${signals.mistakeCount === 1 ? "" : "s"} — start there.`);
    if (signals.avgAcc && signals.avgAcc < 0.7) tips.push(`Your recent accuracy is ${Math.round(signals.avgAcc * 100)}%. A 5-minute rapid pass should lift it.`);
    if (signals.decks === 0) tips.push("You haven't built flashcards yet — spaced repetition is your best long-term retention tool.");
    if (signals.mindMaps === 0) tips.push("A mind map will give you a one-glance view of the chapter.");
    if (tips.length === 0) tips.push("You're in strong shape — a 2-minute pass and you're set.");
    return tips.slice(0, 3);
  }, [signals]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-border/60 bg-gradient-to-b from-primary/5 to-transparent p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-center gap-6 justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-widest font-bold text-primary flex items-center gap-2">
              <RepeatIcon className="w-3.5 h-3.5" /> Revise
            </div>
            <h2 className="mt-1 text-2xl md:text-3xl font-semibold tracking-tight">Made for you, based on how you studied {hub.title}.</h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
              Every revision artifact below is generated from your notes, quizzes, mistakes and Raman conversations — nothing generic.
            </p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-1 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground"><Timer className="w-4 h-4" />{progress.sessions} revision session{progress.sessions === 1 ? "" : "s"}</div>
            {progress.lastAt && <div className="text-xs text-muted-foreground">Last: {new Date(progress.lastAt).toLocaleString()}</div>}
          </div>
        </div>
        <div className="mt-5 grid gap-2">
          {coaching.map((c, i) => (
            <div key={i} className="text-sm flex items-start gap-2 text-foreground/90">
              <Sparkles className="w-3.5 h-3.5 mt-1 text-primary shrink-0" />
              <span>{c}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Rapid Revision */}
      <section>
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Zap className="w-4 h-4 text-primary" /> Rapid revision
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
          {RAPID_MODES.map((m) => {
            const active = activeRapid === m.key;
            return (
              <button
                key={m.key}
                onClick={() => setActiveRapid(m.key)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  active ? "border-primary bg-primary/5" : "border-border/60 hover:border-primary/40"
                }`}
              >
                <div className="text-sm font-medium">{m.label}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">{m.blurb}</div>
              </button>
            );
          })}
        </div>
        <Card className="p-6">
          {rapidMut.isPending ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Preparing your {RAPID_MODES.find(m => m.key === activeRapid)!.label.toLowerCase()} revision…</div>
          ) : cache.rapid && cache.rapid.mode === activeRapid ? (
            <>
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown>{cache.rapid.content}</ReactMarkdown>
              </div>
              <div className="mt-4 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => rapidMut.mutate(activeRapid)}>
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />Regenerate
                </Button>
              </div>
            </>
          ) : (
            <div className="text-center py-6">
              <div className="text-sm text-muted-foreground mb-4">Generate a personalized {RAPID_MODES.find(m => m.key === activeRapid)!.label.toLowerCase()} pass.</div>
              <Button onClick={() => rapidMut.mutate(activeRapid)}>
                <Sparkles className="w-4 h-4 mr-2" />Prepare revision
              </Button>
            </div>
          )}
        </Card>
      </section>

      {/* One-page revision */}
      <section>
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <FileText className="w-4 h-4 text-primary" /> One-page revision sheet
        </div>
        <Card className="p-6">
          {onePagerMut.isPending ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Composing your revision sheet…</div>
          ) : cache.onePager ? (
            <>
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown>{cache.onePager.content}</ReactMarkdown>
              </div>
              <div className="mt-4 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => onePagerMut.mutate()}>
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />Regenerate
                </Button>
              </div>
            </>
          ) : (
            <div className="text-center py-6">
              <div className="text-sm text-muted-foreground mb-4">Chapter summary, definitions, formulas, and exam tips on one page.</div>
              <Button onClick={() => onePagerMut.mutate()}>
                <Sparkles className="w-4 h-4 mr-2" />Generate revision sheet
              </Button>
            </div>
          )}
        </Card>
      </section>

      {/* Memory tricks */}
      <section>
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Lightbulb className="w-4 h-4 text-primary" /> Memory tricks
        </div>
        <Card className="p-6">
          {memoryMut.isPending ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Finding mnemonics that actually help…</div>
          ) : cache.memory ? (
            <>
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown>{cache.memory.content}</ReactMarkdown>
              </div>
              <div className="mt-4">
                <Button size="sm" variant="secondary" onClick={() => memoryMut.mutate()}>
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />Regenerate
                </Button>
              </div>
            </>
          ) : (
            <div className="text-center py-6">
              <div className="text-sm text-muted-foreground mb-4">Mnemonics, acronyms, analogies and visual cues — only when they help.</div>
              <Button onClick={() => memoryMut.mutate()}>
                <Brain className="w-4 h-4 mr-2" />Generate memory aids
              </Button>
            </div>
          )}
        </Card>
      </section>

      {/* Studios integration — deep links */}
      <section>
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Layers className="w-4 h-4 text-primary" /> Flashcards & mind maps
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <StudioCard
            icon={Layers} title="Personalized flashcards"
            blurb={data.decks.length > 0
              ? `You have ${data.decks.length} deck${data.decks.length === 1 ? "" : "s"} for this chapter. Review them or generate more from weak topics.`
              : "Generate flashcards from your weak topics and mistake book — synced with Flashcards Studio."}
            actionLabel={data.decks.length > 0 ? "Review decks" : "Generate flashcards"}
            to="/ai/flashcards-studio" search={{ topic: hub.title }}
          />
          <StudioCard
            icon={Network} title="Chapter mind map"
            blurb={data.mindMaps.length > 0
              ? `You've built ${data.mindMaps.length} mind map${data.mindMaps.length === 1 ? "" : "s"} — open, expand and export from the studio.`
              : "One-glance view of the chapter — synced with Mind Map Studio."}
            actionLabel={data.mindMaps.length > 0 ? "Open mind map" : "Generate mind map"}
            to="/ai/mind-maps" search={{ topic: hub.title }}
          />
        </div>
      </section>

      {/* Weak areas call-out */}
      {signals.mistakeCount > 0 && (
        <Card className="p-5 border-amber-500/30 bg-amber-500/5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5" />
            <div className="flex-1">
              <div className="font-medium text-sm">Fix your mistakes first</div>
              <div className="text-xs text-muted-foreground mt-1">
                {signals.mistakeCount} unresolved mistake{signals.mistakeCount === 1 ? "" : "s"} for this chapter. Re-attempting them is the single highest-yield revision.
              </div>
              <div className="mt-3">
                <Link to="/mistake-book"><Button size="sm" variant="secondary">Open Mistake Book<ArrowRight className="w-3.5 h-3.5 ml-1.5" /></Button></Link>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Journey complete footer */}
      <div className="rounded-2xl border border-border/60 bg-card/60 p-6 text-center">
        <Badge variant="secondary" className="mb-3">Learning journey complete</Badge>
        <div className="text-lg font-semibold">You've moved through every stage of {hub.title}.</div>
        <p className="text-sm text-muted-foreground mt-1 max-w-xl mx-auto">
          Come back anytime — the Study Hub remembers everything and will keep coaching you toward true mastery.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 justify-center">
          <Link to="/study-hub/$topic" params={{ topic: slug }} search={{ stage: "archive" }}>
            <Button><Archive className="w-4 h-4 mr-2" />View Archive</Button>
          </Link>
          <Link to="/dashboard">
            <Button variant="secondary"><Home className="w-4 h-4 mr-2" />Return to Dashboard</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

function StudioCard({
  icon: Icon, title, blurb, actionLabel, to, search,
}: {
  icon: any; title: string; blurb: string; actionLabel: string;
  to: string; search?: Record<string, any>;
}) {
  return (
    <Card className="p-5 hover:border-primary/40 transition-colors">
      <div className="flex items-start gap-3">
        <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary shrink-0">
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-medium">{title}</div>
          <p className="text-xs text-muted-foreground mt-1">{blurb}</p>
          <div className="mt-3">
            <Link to={to} search={search as any}>
              <Button size="sm" variant="secondary">{actionLabel}<ArrowRight className="w-3.5 h-3.5 ml-1.5" /></Button>
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}
