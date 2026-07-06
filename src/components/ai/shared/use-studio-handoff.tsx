// Studio-side handoff: any learning studio can drop this in to auto-prefill
// from the active LearningContext without asking the student anything.
//
// Usage in a studio:
//   const handoff = useStudioHandoff({
//     source: "notes",
//     onContext: (ctx) => { setTopic(ctx.topic); triggerGenerate(ctx); },
//   });
//   return (<> {handoff.banner} … </>)
import * as React from "react";
import { Loader2, Sparkles } from "lucide-react";
import {
  enrichLearningContext,
  getActiveContextId,
  getLearningContext,
  type LearningContext,
  type LearningSource,
} from "@/lib/learning-context";

const LABELS: Record<LearningSource, string> = {
  raman: "conversation",
  notes: "notes",
  quiz: "quiz",
  flashcards: "flashcards",
  mindmap: "mind map",
  "mock-test": "mock test",
  revision: "revision plan",
};

export function useStudioHandoff(opts: {
  source: LearningSource;
  /** Called once with the incoming context. Return `true` if it was consumed
   *  (banner will hide); return `false`/`undefined` to keep it visible. */
  onContext?: (ctx: LearningContext) => boolean | void;
  /** Optional URL search — if it contains `contextId`, that wins over active. */
  search?: Record<string, unknown>;
}) {
  const { source, onContext, search } = opts;
  const [ctx, setCtx] = React.useState<LearningContext | undefined>();
  const [preparing, setPreparing] = React.useState(false);
  const consumed = React.useRef(false);

  React.useEffect(() => {
    if (consumed.current) return;
    const idFromUrl =
      search && typeof search.contextId === "string" ? (search.contextId as string) : undefined;
    const id = idFromUrl ?? getActiveContextId();
    if (!id) return;
    const found = getLearningContext(id);
    if (!found) return;
    setCtx(found);
    setPreparing(true);
    // Give the caller a tick to wire its own state before firing generation.
    const t = window.setTimeout(() => {
      const done = onContext?.(found);
      consumed.current = true;
      if (done !== false) {
        enrichLearningContext(found.id, source, { openedAt: Date.now() });
        setPreparing(false);
      }
    }, 50);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const banner = ctx && preparing ? (
    <div
      role="status"
      className="mb-4 flex items-center gap-3 rounded-2xl border border-brand/30 bg-brand-soft/60 px-4 py-3 text-sm animate-in fade-in slide-in-from-top-2"
    >
      <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-brand/15">
        <Sparkles className="h-4 w-4 text-brand" />
        <Loader2 className="absolute h-8 w-8 animate-spin text-brand/40" />
      </span>
      <div className="min-w-0">
        <div className="font-semibold truncate">
          Preparing your {LABELS[source]} on <span className="text-brand">{ctx.topic}</span>…
        </div>
        <div className="text-[11px] text-muted-foreground truncate">
          Handed off from {LABELS[ctx.source]} · no need to re-enter anything
        </div>
      </div>
    </div>
  ) : null;

  return { context: ctx, preparing, banner };
}
