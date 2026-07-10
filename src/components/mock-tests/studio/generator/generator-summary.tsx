import { Loader2, Wand2, Pencil } from "lucide-react";
import type { SmartPreset } from "./smart-presets";

export function GeneratorSummary({
  preset, examName, loading, onGenerate, onEdit,
}: {
  preset: SmartPreset;
  examName: string | null;
  loading: boolean;
  onGenerate: () => void;
  onEdit: () => void;
}) {
  const rows: Array<[string, string]> = [
    ["Exam", examName || "General"],
    ["Mode", preset.title],
    ["Subjects", preset.summary.subjects.join(", ") || "Mixed"],
    ["Questions", String(preset.count)],
    ["Difficulty", preset.difficulty.replace(/^./, (c) => c.toUpperCase())],
    ["Duration", `${preset.durationMinutes} minutes`],
    ["Estimated readiness impact", `+${preset.readinessImpact}%`],
  ];

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-card border border-border space-y-4">
      <div>
        <h3 className="font-heading font-semibold text-lg">Review your smart mock</h3>
        <p className="text-xs text-muted-foreground mt-0.5">{preset.summary.reason}</p>
      </div>
      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-border/60 py-1.5">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-medium text-right">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sticky bottom-2 sm:static bg-card/95 pt-2">
        <button
          type="button"
          onClick={onEdit}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-border text-sm hover:bg-muted"
        >
          <Pencil className="size-4" /> Edit settings
        </button>
        <button
          type="button"
          onClick={onGenerate}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow disabled:opacity-60"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
          {loading ? "Generating…" : "Generate Smart Mock"}
        </button>
      </div>
    </div>
  );
}
