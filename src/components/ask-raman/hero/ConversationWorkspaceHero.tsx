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

/* ---------- Center stage: Living Knowledge Constellation ---------- */

function ConstellationStage({ busy, reduce }: { busy?: boolean; reduce: boolean | null }) {
  // Deterministic constellation — floating concepts, orbiting satellites,
  // connecting reasoning lines, thinking pulses. No purple, warm-white safe.
  return (
    <div className="relative h-full min-h-[340px] w-full">
      <svg
        viewBox="0 0 900 380"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden
      >
        <defs>
          <radialGradient id="rmn-wash" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="rgba(56,189,248,0.14)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0)" />
          </radialGradient>
          <pattern id="rmn-dots" width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="rgba(15,23,42,0.05)" />
          </pattern>
          <linearGradient id="rmn-line" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(37,99,235,0)" />
            <stop offset="50%" stopColor="rgba(37,99,235,0.55)" />
            <stop offset="100%" stopColor="rgba(37,99,235,0)" />
          </linearGradient>
        </defs>

        <rect width="900" height="380" fill="url(#rmn-dots)" />
        <rect width="900" height="380" fill="url(#rmn-wash)" />

        {/* connecting reasoning lines — gentle draw-in */}
        <g>
          {CONNECTIONS.map(([a, b], i) => {
            const p1 = CONCEPTS[a];
            const p2 = CONCEPTS[b];
            return (
              <motion.line
                key={i}
                x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                stroke="url(#rmn-line)"
                strokeWidth={1}
                initial={reduce ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.9 }}
                transition={{ duration: 1.8, delay: 0.2 + i * 0.1, ease: [0.4, 0, 0.2, 1] }}
              />
            );
          })}
        </g>

        {/* orbit rings — extremely subtle */}
        <g opacity={0.35}>
          <circle cx="450" cy="190" r="120" fill="none" stroke="rgba(37,99,235,0.18)" strokeDasharray="2 6" />
          <circle cx="450" cy="190" r="170" fill="none" stroke="rgba(37,99,235,0.12)" strokeDasharray="2 8" />
        </g>

        {/* floating concept nodes */}
        {CONCEPTS.map((n, i) => (
          <motion.g
            key={i}
            initial={reduce ? false : { opacity: 0, scale: 0.6 }}
            animate={reduce
              ? { opacity: 1, scale: 1 }
              : {
                  opacity: 1,
                  scale: 1,
                  y: [0, -3, 0, 3, 0],
                }}
            transition={reduce
              ? { duration: 0.4, delay: 0.1 + i * 0.05 }
              : {
                  opacity: { duration: 0.6, delay: 0.2 + i * 0.06, ease: [0.4, 0, 0.2, 1] },
                  scale: { duration: 0.6, delay: 0.2 + i * 0.06, ease: [0.4, 0, 0.2, 1] },
                  y: { duration: 6 + (i % 4), repeat: Infinity, ease: "easeInOut", delay: i * 0.15 },
                }}
          >
            <circle cx={n.x} cy={n.y} r={n.r + 4} fill={n.color} opacity={0.15} />
            <circle cx={n.x} cy={n.y} r={n.r} fill={n.color} />
          </motion.g>
        ))}

        {/* orbiting satellites — slow rotation, halted when reduced motion */}
        {!reduce && (
          <g>
            {ORBITS.map((o, i) => (
              <motion.g
                key={i}
                style={{ transformOrigin: "450px 190px" }}
                animate={{ rotate: 360 }}
                transition={{ duration: o.dur, repeat: Infinity, ease: "linear" }}
              >
                <circle cx={450 + o.r} cy={190} r={o.size} fill={o.color} opacity={0.85} />
              </motion.g>
            ))}
          </g>
        )}
      </svg>

      {/* Center Raman avatar */}
      <div className="absolute inset-0 grid place-items-center">
        <Floating amplitude={reduce ? 0 : 4} duration={7}>
          <div className="relative">
            <Pulse duration={busy ? 1.4 : 3.8} scale={busy ? 1.09 : 1.04}>
              <div className="size-40 rounded-full bg-gradient-to-br from-primary/25 to-primary/5 blur-xl" />
            </Pulse>
            <div className="absolute inset-0 grid place-items-center">
              <div className="size-24 rounded-full bg-gradient-to-br from-primary to-primary/70 shadow-xl grid place-items-center text-primary-foreground">
                <Sparkles className="size-10" />
              </div>
            </div>
            {busy && (
              <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1" aria-hidden>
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

// Warm-palette knowledge nodes — blue / emerald / amber / sky / slate.
const CONCEPTS = [
  { x: 150, y: 130, r: 6, color: "#2563eb" },  // blue
  { x: 140, y: 250, r: 5, color: "#10b981" },  // emerald
  { x: 770, y: 120, r: 6, color: "#0ea5e9" },  // sky
  { x: 780, y: 260, r: 5, color: "#f59e0b" },  // amber
  { x: 500, y: 40,  r: 4, color: "#3b82f6" },  // blue
  { x: 400, y: 340, r: 4, color: "#06b6d4" },  // cyan
  { x: 260, y: 60,  r: 3, color: "#64748b" },  // slate
  { x: 640, y: 330, r: 3, color: "#64748b" },  // slate
];

const CONNECTIONS: [number, number][] = [
  [0, 4], [4, 2], [2, 3], [3, 7], [7, 5], [5, 1], [1, 6], [6, 0],
  [0, 2], [1, 3],
];

const ORBITS = [
  { r: 118, size: 3, color: "#2563eb", dur: 22 },
  { r: 170, size: 2.5, color: "#10b981", dur: 34 },
  { r: 170, size: 2.5, color: "#f59e0b", dur: 40 },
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
