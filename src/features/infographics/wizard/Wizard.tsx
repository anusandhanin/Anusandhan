/**
 * Wizard — fullscreen guided infographic generation.
 *
 * Owns: step orchestration, keyboard shortcuts, live preview sidebar,
 * generation overlay. Business logic (block generation, persistence)
 * stays with the caller via `onCreate`.
 */
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useWizardState } from "./use-wizard-state";
import { LivePreview } from "./LivePreview";
import { GenerationProgress } from "./GenerationProgress";
import {
  TopicStep, SubjectStep, AudienceStep, GoalStep, VisualStep,
  ThemeStep, PaletteStep, OutputStep, SummaryStep,
} from "./steps";
import { visualToTemplate, paletteToRouteTheme } from "./types";

export interface WizardResult {
  template: string;
  routeTheme: string;
  title: string;
  orientation: "portrait" | "landscape";
  sections?: Array<{ heading: string; bullets: string[]; stat?: string }>;
  raw: unknown;
}

export function Wizard({ onCancel, onGenerate }: {
  onCancel: () => void;
  onGenerate: (r: WizardResult) => void;
}) {
  const { state, update, reset, next, back, recommendation, resolvedVisual } = useWizardState();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const canAdvance = (() => {
    switch (state.step) {
      case 1: return state.topic.trim().length > 0;
      case 2: return !!state.subject;
      case 3: return !!state.audience;
      case 4: return !!state.goal;
      default: return true;
    }
  })();

  const handleGenerate = useCallback(async () => {
    setBusy(true);
    setDone(false);
    try {
      const { generateInfographic } = await import("@/lib/ai.functions");
      const res: any = await generateInfographic({
        data: { topic: state.topic },
      }).catch(() => null);
      setDone(true);
      // Small delay so the checklist finishes animating.
      await new Promise((r) => setTimeout(r, 500));
      onGenerate({
        template: visualToTemplate(resolvedVisual),
        routeTheme: paletteToRouteTheme(state.palette),
        title: res?.title || state.topic,
        orientation: state.orientation,
        sections: res?.sections,
        raw: res,
      });
      reset();
    } catch (e: any) {
      toast.error(e?.message || "Generation failed");
      setBusy(false);
    }
  }, [state, resolvedVisual, onGenerate, reset]);

  // Keyboard: Enter advances (or generates on final), Esc closes.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onCancel(); return; }
      if (e.key === "Enter" && !e.shiftKey) {
        const target = e.target as HTMLElement;
        if (target?.tagName === "TEXTAREA") return;
        e.preventDefault();
        if (state.step === 8) { if (!busy) void handleGenerate(); }
        else if (canAdvance) next();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [state.step, canAdvance, busy, next, onCancel, handleGenerate]);

  const bodyProps = { state, update };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center sm:p-6">
      <div className="bg-[#faf9f6] w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-[1180px] sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 sm:px-8 py-4 border-b border-black/5 shrink-0">
          <div className="size-8 rounded-xl bg-black text-white grid place-items-center">
            <Sparkles className="size-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-sm sm:text-base">Create infographic</div>
            <div className="text-[11px] text-black/50">Guided by Raman · Step {state.step} of 8</div>
          </div>
          <button onClick={onCancel} className="size-9 grid place-items-center rounded-xl hover:bg-black/5" aria-label="Close wizard">
            <X className="size-4" />
          </button>
        </div>

        {/* Progress */}
        <div className="px-5 sm:px-8 pt-3 shrink-0">
          <div className="h-1.5 rounded-full bg-black/5 overflow-hidden">
            <div className="h-full bg-black transition-all duration-500 ease-out"
              style={{ width: `${(state.step / 8) * 100}%` }} />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid lg:grid-cols-[minmax(0,1fr)_360px] overflow-hidden">
          <div className="overflow-y-auto px-5 sm:px-8 py-6 sm:py-8">
            {state.step === 1 && <TopicStep {...bodyProps} />}
            {state.step === 2 && <SubjectStep {...bodyProps} />}
            {state.step === 3 && <AudienceStep {...bodyProps} />}
            {state.step === 4 && <GoalStep {...bodyProps} />}
            {state.step === 5 && <VisualStep {...bodyProps} recommendation={recommendation} />}
            {state.step === 6 && <ThemeStep {...bodyProps} />}
            {state.step === 7 && <PaletteStep {...bodyProps} />}
            {state.step === 8 && (
              <div className="space-y-6">
                <OutputStep {...bodyProps} />
                <SummaryStep {...bodyProps} resolvedVisual={resolvedVisual} onGenerate={handleGenerate} busy={busy} />
              </div>
            )}
          </div>

          {/* Live preview sidebar (desktop only) */}
          <aside className="hidden lg:flex flex-col border-l border-black/5 bg-white/40 p-6 overflow-y-auto">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-black/50 mb-3">Live preview</div>
            <LivePreview topic={state.topic} theme={state.theme} palette={state.palette} visual={resolvedVisual} />
            <div className="mt-4 text-xs text-black/50 leading-relaxed">
              Updates as you change theme, palette, or layout.
            </div>
          </aside>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-8 py-4 border-t border-black/5 bg-white shrink-0">
          <button onClick={state.step > 1 ? back : onCancel}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-black/70 hover:bg-black/5">
            <ChevronLeft className="size-4" />
            {state.step > 1 ? "Back" : "Cancel"}
          </button>
          <div className="text-[11px] text-black/40 hidden sm:block">Enter to continue · Esc to close</div>
          {state.step < 8 ? (
            <button onClick={next} disabled={!canAdvance}
              className="inline-flex items-center gap-1.5 rounded-xl bg-black text-white px-4 py-2 text-sm font-semibold disabled:opacity-30">
              Next <ChevronRight className="size-4" />
            </button>
          ) : (
            <button onClick={handleGenerate} disabled={busy || !state.topic}
              className="inline-flex items-center gap-1.5 rounded-xl bg-black text-white px-4 py-2 text-sm font-semibold disabled:opacity-30">
              <Sparkles className="size-4" /> Generate
            </button>
          )}
        </div>
      </div>

      {busy && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/50 backdrop-blur-sm px-4">
          <GenerationProgress done={done} />
        </div>
      )}
    </div>
  );
}
