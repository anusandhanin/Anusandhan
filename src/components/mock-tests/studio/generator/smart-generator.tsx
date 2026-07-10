import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useSelectedExam } from "@/lib/exam-context";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import { useMockDashboardMetrics } from "../dashboard/metrics";
import {
  buildIntentCatalog,
  buildSmartPreset,
  type IntentId,
  type SmartPreset,
} from "./smart-presets";
import { IntentSelector } from "./intent-selector";
import { GeneratorSummary } from "./generator-summary";
import { runMockGeneration } from "./pipeline";

export type SmartGeneratorProps = {
  tests: MockTest[];
  attempts: MockAttempt[];
  onCancel: () => void;
  onCreated: (t: MockTest) => void;
  onPyq: () => void;
  onOpenAdvanced: () => void;
};

export function SmartGenerator({
  tests, attempts, onCancel, onCreated, onPyq, onOpenAdvanced,
}: SmartGeneratorProps) {
  const metrics = useMockDashboardMetrics({ tests, attempts, continueId: null });
  const { exam } = useSelectedExam();
  const examName = exam?.short_name || exam?.name || null;

  const intents = useMemo(() => buildIntentCatalog(metrics), [metrics]);
  const [intent, setIntent] = useState<IntentId | null>(null);
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);

  const preset: SmartPreset | null = useMemo(() => {
    if (!intent) return null;
    return buildSmartPreset(intent, { metrics, examName, topic: topic || undefined });
  }, [intent, metrics, examName, topic]);

  const handleIntent = (id: IntentId) => {
    if (id === "pyq_based") {
      onPyq();
      return;
    }
    setIntent(id);
  };

  const generate = async () => {
    if (!preset) return;
    setLoading(true);
    try {
      const t = await runMockGeneration({
        title: preset.title,
        exam: preset.exam,
        source: "topic",
        sourceLabel: preset.sourceLabel,
        subject: preset.subject,
        chapters: preset.chapters,
        language: preset.language,
        mode: preset.mode,
        difficulty: preset.difficulty,
        count: preset.count,
        durationMinutes: preset.durationMinutes,
        marksPerQuestion: preset.marksPerQuestion,
        negativeMarking: preset.negativeMarking,
        randomizeQuestions: preset.randomizeQuestions,
        randomizeOptions: preset.randomizeOptions,
        types: preset.types,
      });
      onCreated(t);
    } catch (e: any) {
      toast.error(e?.message || "AI generation failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const needsTopic = intent === "topic_revision";

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <button
          aria-label="Back"
          onClick={intent ? () => setIntent(null) : onCancel}
          className="p-2 rounded-lg hover:bg-muted"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {intent ? "Confirm your mock" : "What would you like to practice?"}
          </h1>
          <p className="text-xs text-muted-foreground">
            {intent
              ? "Raman has prefilled the ideal settings — review and launch."
              : examName
                ? `Personalised for ${examName}. Two taps to a mock.`
                : "Two taps to a mock — Raman fills the rest."}
          </p>
        </div>
      </div>

      {!intent && (
        <IntentSelector intents={intents} value={intent} onChange={handleIntent} />
      )}

      {intent && preset && (
        <div className="space-y-4">
          {needsTopic && (
            <div className="p-4 rounded-2xl bg-card border border-border">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Topic to revise
              </label>
              <input
                autoFocus
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Fluid Mechanics"
                className="mt-1 w-full bg-transparent outline-none border-b border-border focus:border-indigo-500 py-1.5 text-sm"
              />
            </div>
          )}
          <GeneratorSummary
            preset={preset}
            examName={examName}
            loading={loading}
            onGenerate={generate}
            onEdit={onOpenAdvanced}
          />
        </div>
      )}
    </div>
  );
}
