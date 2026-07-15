/**
 * InteractiveExplanation — post-answer scaffold.
 * Correct → Why → Misconception → Trick → Related → Actions.
 */
import { CheckCircle2, XCircle, Sparkles, BookOpen, StickyNote, GitBranch, MessageCircle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface Explanation {
  correct: string;
  why: string;
  misconception?: string;
  trick?: string;
  related?: string[];
}

interface Props {
  isCorrect: boolean;
  chosen?: string;
  explanation: Explanation;
  onAskRaman?: () => void;
  onCreateFlashcard?: () => void;
  onGenerateNotes?: () => void;
  onOpenMindMap?: () => void;
  onPracticeAgain?: () => void;
  className?: string;
}

export function InteractiveExplanation({
  isCorrect, chosen, explanation,
  onAskRaman, onCreateFlashcard, onGenerateNotes, onOpenMindMap, onPracticeAgain,
  className,
}: Props) {
  return (
    <div className={cn("rounded-2xl border bg-card p-5 animate-fade-in", className)}>
      <div className="flex items-center gap-2">
        {isCorrect ? (
          <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden />
        ) : (
          <XCircle className="h-5 w-5 text-rose-600" aria-hidden />
        )}
        <div className="text-sm font-semibold">
          {isCorrect ? "Correct" : "Not quite"}
        </div>
      </div>

      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">Correct answer</dt>
          <dd className="mt-1">{explanation.correct}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">Why</dt>
          <dd className="mt-1 text-muted-foreground">{explanation.why}</dd>
        </div>
        {!isCorrect && chosen && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Why your choice is off</dt>
            <dd className="mt-1 text-muted-foreground">{chosen}</dd>
          </div>
        )}
        {explanation.misconception && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Common misconception</dt>
            <dd className="mt-1 text-muted-foreground">{explanation.misconception}</dd>
          </div>
        )}
        {explanation.trick && (
          <div className="rounded-lg bg-accent/40 p-3">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Memory trick
            </dt>
            <dd className="mt-1">{explanation.trick}</dd>
          </div>
        )}
        {explanation.related && explanation.related.length > 0 && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Related concepts</dt>
            <dd className="mt-1 flex flex-wrap gap-1">
              {explanation.related.map((r) => (
                <span key={r} className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{r}</span>
              ))}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-5 flex flex-wrap gap-2">
        {onAskRaman && (
          <Button variant="outline" size="sm" onClick={onAskRaman}><MessageCircle className="h-4 w-4 mr-1" />Ask Raman</Button>
        )}
        {onPracticeAgain && (
          <Button variant="outline" size="sm" onClick={onPracticeAgain}><RotateCw className="h-4 w-4 mr-1" />Practice again</Button>
        )}
        {onCreateFlashcard && (
          <Button variant="outline" size="sm" onClick={onCreateFlashcard}><StickyNote className="h-4 w-4 mr-1" />Flashcard</Button>
        )}
        {onGenerateNotes && (
          <Button variant="outline" size="sm" onClick={onGenerateNotes}><BookOpen className="h-4 w-4 mr-1" />Notes</Button>
        )}
        {onOpenMindMap && (
          <Button variant="outline" size="sm" onClick={onOpenMindMap}><GitBranch className="h-4 w-4 mr-1" />Mind map</Button>
        )}
      </div>
    </div>
  );
}
