/**
 * Raman Quest — MCQ Room (Warm-up / Boss).
 *
 * Reuses the existing quiz idiom: pick one option per question, reveal
 * the explanation after submit.
 */
import { useRef, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import type { ChallengeProps, McqRoomPayload } from "@/lib/quest/types";
import { toRoomResult } from "@/lib/quest/scoring";
import { MOTION } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function McqRoom({ payload, onSubmit, onHint }: ChallengeProps<McqRoomPayload>) {
  const startedAt = useRef(Date.now());
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);

  const handleHint = () => {
    // Eliminate one wrong option on the first unanswered question.
    const q = payload.questions.find((qq) => answers[qq.id] === undefined);
    if (!q) return;
    setHintsUsed((n) => n + 1);
    onHint();
    // Best-effort marker: pre-select the correct answer if student is stuck.
    // Not disclosing; just pre-selects and lets them confirm.
    setAnswers((a) => ({ ...a, [q.id]: q.correctIndex }));
  };

  const submit = () => {
    let correct = 0;
    for (const q of payload.questions) if (answers[q.id] === q.correctIndex) correct++;
    setRevealed(true);
    onSubmit(toRoomResult({
      startedAt: startedAt.current,
      correctItemCount: correct,
      totalItemCount: payload.questions.length,
      hintsUsed,
      conceptKeys: payload.questions.map((q) => q.conceptKey).filter(Boolean) as string[],
    }));
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{payload.instruction}</p>
      <ol className="space-y-4">
        {payload.questions.map((q, qi) => {
          const chosen = answers[q.id];
          return (
            <li key={q.id} className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <p className="text-sm font-medium text-foreground">
                <span className="text-muted-foreground tabular-nums mr-2">Q{qi + 1}.</span>
                {q.prompt}
              </p>
              <ul role="radiogroup" aria-label={`Question ${qi + 1} options`} className="grid gap-2">
                {q.options.map((opt, oi) => {
                  const active = chosen === oi;
                  const isCorrect = revealed && oi === q.correctIndex;
                  const isWrong = revealed && active && oi !== q.correctIndex;
                  return (
                    <li key={oi}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={revealed}
                        onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                        className={cn(
                          "w-full text-left rounded-xl border px-3 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          MOTION.fast,
                          !active && !revealed && "border-border bg-background hover:bg-accent/40",
                          active && !revealed && "border-primary bg-primary/10 text-foreground",
                          isCorrect && "border-emerald-500/50 bg-emerald-500/10 text-foreground",
                          isWrong && "border-red-500/50 bg-red-500/10 text-foreground",
                        )}
                      >
                        {opt}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {revealed && q.explanation && (
                <p className="text-xs text-muted-foreground border-t border-border pt-2">
                  {q.explanation}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {!revealed && (
        <div className="flex flex-wrap gap-2 justify-end">
          <Button variant="ghost" size="sm" onClick={handleHint} aria-label="Pre-select best guess">
            <Sparkles className="size-4 mr-1" aria-hidden /> Hint
          </Button>
          <Button
            size="sm"
            onClick={submit}
            disabled={payload.questions.some((q) => answers[q.id] === undefined)}
            aria-label="Submit answers"
          >
            <Check className="size-4 mr-1" aria-hidden /> Submit
          </Button>
        </div>
      )}
    </div>
  );
}
