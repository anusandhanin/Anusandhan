import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trophy, Flame, Zap, Target, Brain, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";

type Badge = {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  unlocked: boolean;
  progress?: string;
};

export function AchievementShelf({ data }: { data: LearningHubData }) {
  const o = data.overview;
  const attempted = o.questions_attempted;
  const badges: Badge[] = [
    {
      id: "streak-7",
      label: "7-day streak",
      hint: "Study 7 days in a row",
      icon: Flame,
      unlocked: o.streak_days >= 7,
      progress: `${Math.min(o.streak_days, 7)}/7`,
    },
    {
      id: "streak-30",
      label: "30-day streak",
      hint: "One month of consistency",
      icon: Flame,
      unlocked: o.streak_days >= 30,
      progress: `${Math.min(o.streak_days, 30)}/30`,
    },
    {
      id: "q100",
      label: "Century",
      hint: "Solve 100 questions",
      icon: Target,
      unlocked: attempted >= 100,
      progress: `${Math.min(attempted, 100)}/100`,
    },
    {
      id: "q1000",
      label: "Grinder",
      hint: "Solve 1,000 questions",
      icon: Zap,
      unlocked: attempted >= 1000,
      progress: `${Math.min(attempted, 1000)}/1000`,
    },
    {
      id: "mistakes-tamer",
      label: "Mistake tamer",
      hint: "Resolve 25 mistakes",
      icon: Brain,
      unlocked: o.correct >= 25 && o.wrong > 0,
    },
    {
      id: "first-mock",
      label: "First mock",
      hint: "Complete your first full mock",
      icon: Trophy,
      unlocked: o.total_events > 0,
    },
    {
      id: "explorer",
      label: "AI explorer",
      hint: "Use 3 different learning tools",
      icon: Sparkles,
      unlocked: false,
    },
    {
      id: "top",
      label: "Top performer",
      hint: "70%+ accuracy across 50 questions",
      icon: Trophy,
      unlocked: attempted >= 50 && o.correct / Math.max(attempted, 1) > 0.7,
    },
  ];

  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Trophy className="h-4 w-4 text-amber-500" /> Achievements
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {badges.map((b) => (
          <div
            key={b.id}
            className={`rounded-xl border p-3 text-center transition-all ${
              b.unlocked
                ? "border-amber-500/40 bg-amber-500/5 hover:-translate-y-0.5"
                : "border-border/60 bg-muted/20 opacity-60"
            }`}
          >
            <div
              className={`mx-auto w-10 h-10 rounded-full flex items-center justify-center ${
                b.unlocked
                  ? "bg-amber-500/15 text-amber-500"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <b.icon className="h-5 w-5" />
            </div>
            <div className="mt-2 text-xs font-semibold truncate">{b.label}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2">
              {b.hint}
            </div>
            {b.progress && !b.unlocked && (
              <div className="text-[10px] mt-1 tabular-nums text-primary">
                {b.progress}
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
