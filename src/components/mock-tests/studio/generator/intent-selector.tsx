import { Sparkles } from "lucide-react";
import type { Intent, IntentId } from "./smart-presets";

export function IntentSelector({
  intents, value, onChange,
}: {
  intents: Intent[];
  value: IntentId | null;
  onChange: (id: IntentId) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Choose your goal"
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {intents.map((it) => {
        const Icon = it.icon;
        const active = value === it.id;
        return (
          <button
            key={it.id}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(it.id)}
            className={`text-left p-5 rounded-2xl border transition-colors motion-safe:transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              active
                ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 ring-1 ring-indigo-500/40"
                : "border-border hover:border-indigo-300 dark:hover:border-indigo-700"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="size-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 grid place-items-center">
                <Icon className="size-5" />
              </div>
              {it.recommended && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                  <Sparkles className="size-3" /> AI pick
                </span>
              )}
            </div>
            <div className="mt-3">
              <div className="font-heading font-semibold text-sm">{it.label}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{it.short}</div>
              <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                {it.description}
              </p>
              <div className="text-[11px] text-muted-foreground mt-3">{it.minutesHint}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
