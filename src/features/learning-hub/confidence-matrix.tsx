import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sparkles } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";

export function ConfidenceMatrix({ c }: { c: LearningHubData["confidence"] }) {
  const total = c.hc_correct + c.hc_wrong + c.lc_correct + c.lc_wrong || 1;
  const cells = [
    {
      k: "Correct · High confidence",
      v: c.hc_correct,
      tone: "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400",
      hint: "Solid mastery.",
    },
    {
      k: "Wrong · High confidence",
      v: c.hc_wrong,
      tone: "bg-destructive/10 border-destructive/30 text-destructive",
      hint: "Overconfident — revisit.",
    },
    {
      k: "Correct · Low confidence",
      v: c.lc_correct,
      tone: "bg-primary/10 border-primary/30 text-primary",
      hint: "Underconfident — trust yourself.",
    },
    {
      k: "Wrong · Low confidence",
      v: c.lc_wrong,
      tone: "bg-muted/60 border-border/60 text-foreground",
      hint: "Learning zone — practice.",
    },
  ];
  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" /> Confidence matrix
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        {cells.map((cell) => {
          const pct = Math.round((cell.v / total) * 100);
          return (
            <div
              key={cell.k}
              className={`rounded-xl border p-4 transition-all hover:-translate-y-0.5 ${cell.tone}`}
            >
              <div className="text-[11px] uppercase tracking-wide opacity-80">
                {cell.k}
              </div>
              <div className="text-2xl font-semibold tabular-nums mt-1">
                {cell.v}
                <span className="text-xs font-normal opacity-70 ml-1">
                  ({pct}%)
                </span>
              </div>
              <div className="text-xs opacity-70 mt-1">{cell.hint}</div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
