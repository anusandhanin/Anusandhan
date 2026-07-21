// Premium "Continue your learning journey" card rendered after a meaningful
// Raman reply. Launches the dedicated studio for the current topic with a
// rich `LearningContext` handoff so each studio can auto-generate without
// asking the student to repeat themselves.
import { useNavigate } from "@tanstack/react-router";
import { FileText, Brain, Layers, GitBranch, ClipboardCheck, CalendarClock } from "lucide-react";
import {
  createLearningContext,
  detectDifficulty,
  detectSubject,
  type LearningRecommendation,
} from "@/lib/learning-context";

type Action = {
  key: LearningRecommendation;
  icon: React.ComponentType<{ className?: string }>;
  emoji: string;
  label: string;
  desc: string;
  eta: string;
  to: string;
  accent: string;
};

const ACTIONS: Action[] = [
  { key: "notes",     icon: FileText,       emoji: "📄", label: "Smart Notes",   desc: "Structured, editable notes with equations & images.", eta: "~2 min",  to: "/notes/workspace",             accent: "from-sky-500/20 via-sky-500/10 to-transparent" },
  { key: "quiz",      icon: Brain,          emoji: "🧠", label: "Practice Quiz", desc: "AI-generated questions with instant feedback.",       eta: "~5 min",  to: "/ai/quiz-studio",       accent: "from-violet-500/20 via-violet-500/10 to-transparent" },
  { key: "flashcards",icon: Layers,         emoji: "🃏", label: "Flashcards",    desc: "Spaced-repetition cards to lock this in memory.",     eta: "~3 min",  to: "/ai/flashcards-studio", accent: "from-rose-500/20 via-rose-500/10 to-transparent" },
  { key: "mindmap",   icon: GitBranch,      emoji: "🗺",  label: "Mind Map",      desc: "Visual map of concepts, links & hierarchy.",          eta: "~2 min",  to: "/mind-maps",         accent: "from-emerald-500/20 via-emerald-500/10 to-transparent" },
  { key: "mock-test", icon: ClipboardCheck, emoji: "📝", label: "Mock Test",     desc: "Full exam simulation with timer & analysis.",         eta: "~30 min", to: "/ai/mock-tests",        accent: "from-amber-500/20 via-amber-500/10 to-transparent" },
  { key: "revision",  icon: CalendarClock,  emoji: "📅", label: "Revision Plan", desc: "Add to your spaced-revision schedule.",               eta: "~1 min",  to: "/ai/study-planner",     accent: "from-cyan-500/20 via-cyan-500/10 to-transparent" },
];


export function RamanContinueCard({
  topic,
  highlight,
  conversationSummary,
  language,
}: {
  topic: string;
  highlight?: LearningRecommendation;
  conversationSummary?: string;
  language?: string;
}) {
  const navigate = useNavigate();
  const clean = (topic || "this topic").trim().slice(0, 120);

  const launch = (a: Action) => {
    const ctx = createLearningContext({
      source: "raman",
      topic: clean,
      subject: detectSubject(clean + " " + (conversationSummary ?? "")),
      difficulty: detectDifficulty(conversationSummary ?? ""),
      language,
      conversationSummary,
      recommendation: a.key,
      status: "active",
    });
    navigate({
      to: a.to,
      search: { contextId: ctx.id, topic: clean, fromRaman: "1" } as never,
    });
  };

  return (
    <section
      aria-label="Continue your learning journey"
      className="mt-6 rounded-3xl border border-border/60 bg-gradient-to-br from-background/80 via-background/60 to-muted/30 backdrop-blur-xl p-4 sm:p-5 shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-500"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-widest font-bold text-brand">Continue your learning journey</div>
          <div className="text-sm text-muted-foreground mt-0.5 line-clamp-1">
            Choose your next step for <span className="font-semibold text-foreground">{clean}</span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {ACTIONS.map((a) => {
          const isRec = highlight === a.key;
          return (
            <button
              key={a.key}
              type="button"
              onClick={() => launch(a)}
              className={`group relative overflow-hidden rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] ${
                isRec ? "border-brand ring-2 ring-brand/25 bg-brand-soft" : "border-border/60 bg-card/70"
              }`}
            >
              <div className={`pointer-events-none absolute inset-0 opacity-70 group-hover:opacity-100 transition-opacity bg-gradient-to-br ${a.accent}`} />
              <div className="relative">
                <div className="flex items-center gap-2">
                  <span className="text-base leading-none">{a.emoji}</span>
                  <div className="text-[13px] font-bold truncate">{a.label}</div>
                  {isRec && <span className="ml-auto text-[9px] font-bold uppercase tracking-wider text-brand">Recommended</span>}
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground line-clamp-2 leading-snug">{a.desc}</div>
                <div className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">{a.eta}</div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}


/** Lightweight intent detector — picks the most useful next step from the reply. */
export function pickRecommended(userText: string, assistantText: string): LearningRecommendation | undefined {
  const t = `${userText}\n${assistantText}`.toLowerCase();
  if (/\b(forget|forgot|memori[sz]e|recall|remember)\b/.test(t)) return "flashcards";
  if (/\b(exam tomorrow|test tomorrow|last minute|revise|revision|quick review)\b/.test(t)) return "revision";
  if (/\b(mock|full[-\s]?length|previous year|pyq|simulate)\b/.test(t)) return "mock-test";
  if (/\b(don't understand|confused|explain again|not clear|doubt)\b/.test(t)) return undefined;
  if (/\b(already know|test me|quiz me|practice|questions?)\b/.test(t)) return "quiz";
  if (/\b(visual|diagram|map|connect|relation|overview)\b/.test(t)) return "mindmap";
  // Default after a first explanation: notes.
  return "notes";
}


/** Derive a compact topic label from the last user message. */
export function deriveTopic(userText: string): string {
  const s = (userText || "").trim().replace(/\s+/g, " ");
  // Strip common lead-ins
  const stripped = s.replace(
    /^(please\s+)?(can you\s+)?(explain|teach|tell me about|what (is|are)|help me (with|understand)|describe|summarize|give me an? overview of)\s+/i,
    ""
  );
  return (stripped || s).replace(/[?.!]+$/g, "").slice(0, 100);
}
