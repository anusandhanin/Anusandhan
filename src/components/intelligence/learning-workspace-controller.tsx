/**
 * <LearningWorkspaceController /> — the shared orchestration surface.
 *
 * Purely additive. Drops into any study workspace and provides:
 *   • A seamless "next step" handoff pill (reading → notes → …)
 *   • An adaptive right-side assistant with stage-specific prompts
 *   • A unified session timeline showing every stage the student
 *     has touched in this session
 *   • Focus Mode that hides secondary chrome via a body-level flag
 *   • End-of-session reflection card (synthesized locally)
 *
 * Never fetches. Never mutates global state. Reuses the Learning
 * Compass hook for prediction / momentum context.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Compass,
  Focus,
  Minimize2,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLearningCompass } from "@/lib/learning-compass";
import {
  STAGE_META,
  FLOW_ORDER,
  assistantPromptsFor,
  nextStage,
  synthesizeReflection,
  type WorkspaceStage,
} from "@/lib/workspace-flow";

// Body-level focus flag so pages / layouts can react via CSS if they wish.
const FOCUS_ATTR = "data-focus-mode";

export interface LearningWorkspaceControllerProps {
  /** Current study stage — drives handoffs and assistant prompts. */
  stage: WorkspaceStage;
  /** Optional context line: chapter / concept / subject. */
  context?: string;
  /** Stages the student has already touched this session. */
  visited?: WorkspaceStage[];
  /** Weak concept titles surfaced by SLIE / caller. */
  weakConcepts?: string[];
  /** Mastered concept titles for reflection. */
  masteredConcepts?: string[];
  /** Minutes spent in the current session (for reflection XP). */
  minutes?: number;
  /** Called when the student accepts the suggested handoff. */
  onAdvance?: (next: WorkspaceStage) => void;
  /** Called when an assistant prompt is picked. */
  onAssistantPrompt?: (promptId: string) => void;
  /** Right-side assistant panel visibility. Defaults to true. */
  showAssistant?: boolean;
  /** Show the focus-mode toggle. Defaults to true. */
  allowFocus?: boolean;
  className?: string;
}

export function LearningWorkspaceController(props: LearningWorkspaceControllerProps) {
  const {
    stage, context, visited, weakConcepts, masteredConcepts, minutes,
    onAdvance, onAssistantPrompt,
    showAssistant = true, allowFocus = true, className,
  } = props;

  const compass = useLearningCompass();
  const [focus, setFocus] = useState(false);
  const [showReflection, setShowReflection] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (focus) document.body.setAttribute(FOCUS_ATTR, "true");
    else document.body.removeAttribute(FOCUS_ATTR);
    return () => document.body.removeAttribute(FOCUS_ATTR);
  }, [focus]);

  const next = useMemo(() => nextStage(stage), [stage]);
  const prompts = useMemo(() => assistantPromptsFor(stage), [stage]);
  const visitedSet = useMemo(() => new Set(visited ?? [stage]), [visited, stage]);

  const reflection = useMemo(
    () => synthesizeReflection({
      stagesVisited: Array.from(visitedSet) as WorkspaceStage[],
      weakConcepts, masteredConcepts, minutes,
      nextAction: compass.primary?.title,
    }),
    [visitedSet, weakConcepts, masteredConcepts, minutes, compass.primary],
  );

  const handleAdvance = useCallback(() => {
    onAdvance?.(next.id);
  }, [onAdvance, next.id]);

  const NextIcon = next.icon;

  return (
    <aside
      className={cn(
        "relative rounded-2xl border border-border/60 bg-card/70 p-4 animate-fade-in",
        focus && "shadow-lg",
        className,
      )}
      aria-label="Learning workspace controller"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Compass className="size-3.5 text-primary" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspace flow
            </span>
          </div>
          <h3 className="mt-1 truncate text-sm font-semibold">
            {STAGE_META[stage].label}
            {context && <span className="text-muted-foreground"> · {context}</span>}
          </h3>
        </div>
        <div className="flex items-center gap-1">
          {allowFocus && (
            <button
              type="button"
              onClick={() => setFocus((f) => !f)}
              className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/60 px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground"
              title={focus ? "Exit focus mode" : "Enter focus mode"}
            >
              {focus ? <Minimize2 className="size-3" /> : <Focus className="size-3" />}
              {focus ? "Exit focus" : "Focus"}
            </button>
          )}
        </div>
      </div>

      {/* Session timeline */}
      <ol className="mt-3 flex flex-wrap items-center gap-1">
        {FLOW_ORDER.map((s, i) => {
          const done = visitedSet.has(s);
          const current = s === stage;
          const meta = STAGE_META[s];
          const Icon = meta.icon;
          return (
            <li key={s} className="flex items-center gap-1">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ring-1 transition-colors",
                  current && "bg-primary/10 text-primary ring-primary/30",
                  !current && done && "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400",
                  !current && !done && "bg-muted text-muted-foreground ring-border",
                )}
              >
                {done && !current ? <Check className="size-3" /> : <Icon className="size-3" />}
                {meta.label}
              </span>
              {i < FLOW_ORDER.length - 1 && (
                <ChevronRight className="size-3 text-muted-foreground/60" />
              )}
            </li>
          );
        })}
      </ol>

      {/* Handoff */}
      <div className="mt-3 rounded-xl border border-border/60 bg-background/60 p-3">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Next best step</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{next.cta}</p>
            <p className="line-clamp-1 text-xs text-muted-foreground">
              {compass.primary?.reason ?? "Continue your flow — momentum compounds."}
            </p>
          </div>
          <Link
            to={next.href}
            onClick={handleAdvance}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-sm transition-transform hover:scale-[1.02]"
          >
            <NextIcon className="size-3.5" />
            {next.label}
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>

      {/* Adaptive assistant */}
      {showAssistant && (
        <div className="mt-3">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Ask about this {STAGE_META[stage].label.toLowerCase()}</p>
          <div className="mt-1.5 grid gap-1.5">
            {prompts.map((p) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onAssistantPrompt?.(p.id)}
                  className="group flex items-start gap-2 rounded-lg border border-border/50 bg-card/40 px-2.5 py-1.5 text-left transition-colors hover:border-primary/30 hover:bg-card"
                >
                  <Icon className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{p.label}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{p.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Reflection trigger */}
      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowReflection((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
        >
          <Sparkles className="size-3 text-primary" />
          {showReflection ? "Hide reflection" : "End session · reflect"}
        </button>
        {compass.ready && (
          <span className="text-[11px] text-muted-foreground">
            Readiness {compass.readiness}%
          </span>
        )}
      </div>

      {showReflection && (
        <div className="mt-2 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs animate-fade-in">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Session reflection</p>
            <button
              type="button"
              onClick={() => setShowReflection(false)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Close reflection"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <dl className="mt-2 grid gap-1.5">
            <ReflectionRow label="Studied" value={reflection.studied.join(" · ") || "—"} />
            {reflection.improved.length > 0 && (
              <ReflectionRow label="Improved" value={reflection.improved.join(", ")} />
            )}
            {reflection.weakAreas.length > 0 && (
              <ReflectionRow label="Still weak" value={reflection.weakAreas.join(", ")} />
            )}
            <ReflectionRow label="Suggested next" value={reflection.suggestedNext} />
            <ReflectionRow label="XP earned" value={`+${reflection.xpEarned} XP`} />
          </dl>
        </div>
      )}
    </aside>
  );
}

function ReflectionRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <dt className="w-24 shrink-0 text-[11px] uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 text-xs">{value}</dd>
    </div>
  );
}
