/**
 * Conversation Workspace Hero — Ask Raman's studio surface.
 *
 * Additive: mounts above the existing conversation. Zero business logic —
 * every action is a callback into the host page's existing handlers.
 *
 * Layout: left rail (starters/recent) · center stage (animated Raman) ·
 * right rail (upload/voice/quick actions). Same motion primitives as the
 * Living Graph Hero so the visual language stays consistent.
 */
import { motion, useReducedMotion } from "framer-motion";
import {
  Lightbulb, Camera, ImagePlus, FileText, Mic, Keyboard, Sparkles,
  Plus, MessageSquare, ArrowRight, History as HistoryIcon,
} from "lucide-react";
import { Floating, Pulse, DrawPath } from "@/components/feature-board/animations/primitives";
import { StudioStatChip } from "@/components/studio-hero/StudioStatChip";

type Thread = { id: string; title: string; updatedAt?: number };

export interface ConversationWorkspaceHeroProps {
  threadCount: number;
  lastConversationTitle?: string | null;
  recentThreads: Thread[];
  suggestions: { icon?: string; label: string; prompt: string }[];
  onOpenThread: (id: string) => void;
  onNewThread: () => void;
  onPickSuggestion: (prompt: string) => void;
  onPhoto: () => void;
  onImage: () => void;
  onPdf: () => void;
  onVoice: () => void;
  onType: () => void;
  onOpenHistory?: () => void;
  listening?: boolean;
  busy?: boolean;
}

export function ConversationWorkspaceHero(props: ConversationWorkspaceHeroProps) {
  const {
    threadCount, lastConversationTitle, recentThreads, suggestions,
    onOpenThread, onNewThread, onPickSuggestion,
    onPhoto, onImage, onPdf, onVoice, onType, onOpenHistory,
    listening, busy,
  } = props;
  const reduce = useReducedMotion();

  return (
    <section
      className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-background via-background to-brand-soft/40 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.25)]"
      aria-label="Ask Raman workspace"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(1200px 400px at 15% -10%, color-mix(in oklab, var(--primary) 12%, transparent), transparent 60%), radial-gradient(900px 400px at 100% 110%, color-mix(in oklab, var(--primary) 8%, transparent), transparent 60%)",
        }}
      />

      <div className="relative grid gap-5 p-5 sm:p-6 lg:p-7 xl:grid-cols-[minmax(200px,260px)_1fr_minmax(200px,260px)]">
        {/* Left rail — starters + recent */}
        <aside className="order-2 xl:order-1 flex flex-col gap-4">
          <RailBlock title="Conversation starters">
            <div className="flex flex-col gap-1.5">
              {suggestions.slice(0, 4).map((s) => (
                <button
                  key={s.prompt}
                  onClick={() => onPickSuggestion(s.prompt)}
                  className="group flex items-center gap-2 rounded-xl border border-border/60 bg-card/70 px-3 py-2 text-left text-[13px] transition hover:border-primary/50 hover:bg-primary/5"
                >
                  <span className="text-base leading-none">{s.icon ?? "💡"}</span>
                  <span className="min-w-0 flex-1 truncate">{s.label}</span>
                  <ArrowRight className="size-3.5 shrink-0 opacity-0 transition group-hover:opacity-100" />
                </button>
              ))}
              {suggestions.length === 0 && (
                <p className="text-xs text-muted-foreground px-1">Ask anything to get started.</p>
              )}
            </div>
          </RailBlock>

          <RailBlock title="Recent chats" trailing={
            onOpenHistory ? (
              <button onClick={onOpenHistory} className="text-[11px] text-muted-foreground hover:text-foreground transition">
                All
              </button>
            ) : null
          }>
            <div className="flex flex-col gap-1">
              {recentThreads.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  onClick={() => onOpenThread(t.id)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <MessageSquare className="size-3.5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                </button>
              ))}
              {recentThreads.length === 0 && (
                <p className="text-xs text-muted-foreground px-1">Your recent conversations appear here.</p>
              )}
            </div>
          </RailBlock>
        </aside>

        {/* Center — living constellation */}
        <div className="order-1 flex flex-col gap-4">
          <header className="flex flex-col items-center gap-2 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Ask Raman · Conversation studio
            </p>
            <h1 className="font-heading text-4xl leading-[1.05] tracking-tight text-foreground md:text-5xl">
              Ask Raman
            </h1>
            <p className="max-w-md text-sm text-muted-foreground md:text-[15px]">
              Learn, explore, solve and understand anything.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <StudioStatChip label="Conversations" value={threadCount} />
              <StudioStatChip label="Answer modes" value={5} />
              <StudioStatChip label={listening ? "Listening…" : busy ? "Thinking…" : "Ready"} value="•" />
            </div>
            {lastConversationTitle ? (
              <p className="text-xs text-muted-foreground">
                Last: <span className="text-foreground/80">{lastConversationTitle}</span>
              </p>
            ) : null}
          </header>

          <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-card/60 backdrop-blur-sm">
            <ConstellationStage busy={busy} reduce={reduce} />
            {/* Composer prompt anchored bottom */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-4">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-border/60 bg-background/90 p-2 shadow-lg backdrop-blur">
                <button onClick={onType} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                  <Keyboard className="size-3.5" /> Type a question
                </button>
                <button onClick={onNewThread} className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-background px-3 py-2 text-xs font-medium transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
                  <Plus className="size-3.5" /> New thread
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right rail — upload & quick actions */}
        <aside className="order-3 flex flex-col gap-4">
          <RailBlock title="Bring your material">
            <div className="grid grid-cols-2 gap-2">
              <ActionTile icon={<Camera className="size-4" />} label="Photo" onClick={onPhoto} />
              <ActionTile icon={<ImagePlus className="size-4" />} label="Image" onClick={onImage} />
              <ActionTile icon={<FileText className="size-4" />} label="PDF" onClick={onPdf} />
              <ActionTile
                icon={<Mic className="size-4" />}
                label={listening ? "Listening…" : "Voice"}
                onClick={onVoice}
                active={listening}
              />
            </div>
          </RailBlock>

          <RailBlock title="Quick actions">
            <div className="flex flex-col gap-1.5">
              <QuickAction icon={<Sparkles className="size-3.5" />} label="Explain simply" onClick={() => onPickSuggestion("Explain this simply, step by step.")} />
              <QuickAction icon={<Lightbulb className="size-3.5" />} label="Give me an example" onClick={() => onPickSuggestion("Give me a concrete example.")} />
              <QuickAction icon={<HistoryIcon className="size-3.5" />} label="Revise from last chat" onClick={() => onPickSuggestion("Revise the key ideas from our last conversation.")} />
            </div>
          </RailBlock>
        </aside>
      </div>
    </section>
  );
}

/* ---------- Center stage: animated Raman ---------- */

function RamanStage({ busy, reduce }: { busy?: boolean; reduce: boolean | null }) {
  return (
    <div className="relative h-full min-h-[320px] w-full">
      <svg viewBox="0 0 900 360" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <radialGradient id="rmn-wash" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="rgba(56,189,248,0.14)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0)" />
          </radialGradient>
          <pattern id="rmn-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="rgba(15,23,42,0.05)" />
          </pattern>
        </defs>
        <rect width="900" height="360" fill="url(#rmn-dots)" />
        <rect width="900" height="360" fill="url(#rmn-wash)" />

        {/* reasoning paths radiating from center */}
        <g>
          {REASONING_PATHS.map((d, i) => (
            <DrawPath key={i} d={d} stroke="rgba(37,99,235,0.45)" strokeWidth={1.4} duration={6 + (i % 3)} delay={i * 0.35} dashed />
          ))}
        </g>

        {/* small knowledge nodes */}
        {KNOWLEDGE_NODES.map((n, i) => (
          <motion.circle
            key={i}
            cx={n.x} cy={n.y} r={n.r}
            fill={n.color}
            initial={reduce ? false : { opacity: 0, scale: 0 }}
            animate={{ opacity: 0.9, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 + i * 0.08, ease: [0.4, 0, 0.2, 1] }}
          />
        ))}
      </svg>

      {/* Center Raman avatar */}
      <div className="absolute inset-0 grid place-items-center">
        <Floating amplitude={4} duration={7}>
          <div className="relative">
            {/* outer halo */}
            <Pulse duration={busy ? 1.4 : 3.6} scale={busy ? 1.08 : 1.04}>
              <div className="size-40 rounded-full bg-gradient-to-br from-primary/25 to-primary/5 blur-xl" />
            </Pulse>
            {/* avatar disc */}
            <div className="absolute inset-0 grid place-items-center">
              <div className="size-24 rounded-full bg-gradient-to-br from-primary to-primary/70 shadow-xl grid place-items-center text-primary-foreground">
                <Lightbulb className="size-10" />
              </div>
            </div>
            {/* thinking dots when busy */}
            {busy && (
              <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                <span className="size-1.5 rounded-full bg-primary animate-pulse [animation-delay:150ms]" />
                <span className="size-1.5 rounded-full bg-primary animate-pulse [animation-delay:300ms]" />
              </div>
            )}
          </div>
        </Floating>
      </div>
    </div>
  );
}

const REASONING_PATHS = [
  "M 450 180 Q 300 100 150 140",
  "M 450 180 Q 300 260 150 240",
  "M 450 180 Q 600 100 780 130",
  "M 450 180 Q 600 260 780 250",
  "M 450 180 Q 450 60 500 40",
  "M 450 180 Q 450 300 400 340",
];

const KNOWLEDGE_NODES = [
  { x: 150, y: 140, r: 6, color: "#10b981" },
  { x: 150, y: 240, r: 5, color: "#f59e0b" },
  { x: 780, y: 130, r: 6, color: "#3b82f6" },
  { x: 780, y: 250, r: 5, color: "#a855f7" },
  { x: 500, y: 40, r: 4, color: "#f97316" },
  { x: 400, y: 340, r: 4, color: "#06b6d4" },
];

/* ---------- Rail primitives ---------- */

function RailBlock({ title, children, trailing }: { title: string; children: React.ReactNode; trailing?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/70 p-3 backdrop-blur-sm">
      <div className="flex items-center justify-between px-1 pb-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
        {trailing}
      </div>
      {children}
    </div>
  );
}

function ActionTile({ icon, label, onClick, active }: { icon: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`group flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition ${
        active
          ? "border-primary/60 bg-primary/10 text-primary"
          : "border-border/60 bg-background/70 hover:border-primary/40 hover:bg-primary/5"
      }`}
    >
      <span className="text-primary">{icon}</span>
      <span className="text-xs font-medium">{label}</span>
    </button>
  );
}

function QuickAction({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
    >
      <span className="text-primary">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
}
