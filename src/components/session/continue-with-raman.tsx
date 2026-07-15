/**
 * ContinueWithRaman — resume card, not "Continue Practice".
 */
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  chapter: string;
  progressPct: number;
  struggledWith?: string;
  estMinutes: number;
  onContinue: () => void;
  className?: string;
}

export function ContinueWithRaman({
  chapter, progressPct, struggledWith, estMinutes, onContinue, className,
}: Props) {
  return (
    <div className={cn("rounded-2xl border bg-card p-5", className)}>
      <div className="flex items-center gap-2 text-xs text-primary uppercase tracking-wide">
        <Sparkles className="h-3.5 w-3.5" /> Continue with Raman
      </div>
      <p className="mt-2 text-sm">
        Yesterday you completed <span className="font-medium">{progressPct}%</span> of{" "}
        <span className="font-medium">{chapter}</span>.
        {struggledWith && <> You struggled with <span className="font-medium">{struggledWith}</span>.</>}
        {" "}Let's spend {estMinutes} minutes fixing it.
      </p>
      <Button onClick={onContinue} className="mt-4">
        Resume <ArrowRight className="h-4 w-4 ml-1" />
      </Button>
    </div>
  );
}
