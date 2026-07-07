// Reusable Adaptive Recommendations panel (Slice 2.2c).
//
// One component, used everywhere recommendations should surface
// (Performance Dashboard, upcoming Daily Mission, planner, feature-empty
// states). It fetches server-computed recommendations and renders each
// as a one-click actionable card with reason + expected benefit.

import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen, Brain, Clock, GraduationCap, Layers, Lightbulb,
  MessageSquare, NotebookPen, RefreshCw, Rocket, Sparkles, Target, Zap,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getRecommendations, type Recommendation, type RecommendationKind } from "@/lib/recommendations.functions";

const ICON: Record<RecommendationKind, React.ReactNode> = {
  study_notes: <NotebookPen className="h-4 w-4" />,
  flashcards: <Layers className="h-4 w-4" />,
  mind_map: <Brain className="h-4 w-4" />,
  pyq_practice: <Zap className="h-4 w-4" />,
  ai_practice: <Sparkles className="h-4 w-4" />,
  chapter_quiz: <BookOpen className="h-4 w-4" />,
  mini_mock: <GraduationCap className="h-4 w-4" />,
  full_mock: <GraduationCap className="h-4 w-4" />,
  revision: <RefreshCw className="h-4 w-4" />,
  ask_raman: <MessageSquare className="h-4 w-4" />,
  continue_session: <Rocket className="h-4 w-4" />,
  increase_difficulty: <Target className="h-4 w-4" />,
  reduce_difficulty: <Target className="h-4 w-4" />,
  planner_update: <Lightbulb className="h-4 w-4" />,
  daily_mission: <Rocket className="h-4 w-4" />,
};

export function useRecommendations() {
  const fn = useServerFn(getRecommendations);
  return useQuery({
    queryKey: ["recommendations"],
    queryFn: () => fn(),
    staleTime: 60_000,
  });
}

export function NextActionsPanel({ limit = 5, compact = false }: { limit?: number; compact?: boolean }) {
  const { data, isLoading } = useRecommendations();
  const recs = (data ?? []).slice(0, limit);

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" /> Raman's next best actions
        </CardTitle>
        <CardDescription>
          Personal, ranked by impact on your exam readiness — updates after every session.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading ? (
          <div className="grid gap-2 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : recs.length === 0 ? (
          <div className="text-sm text-muted-foreground p-3">
            Complete a PYQ session or quiz to unlock personalized recommendations.
          </div>
        ) : (
          <div className={compact ? "grid gap-2 md:grid-cols-2" : "grid gap-2 md:grid-cols-2 lg:grid-cols-3"}>
            {recs.map((r) => <RecommendationCard key={r.id} rec={r} />)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RecommendationCard({ rec }: { rec: Recommendation }) {
  return (
    <div className="rounded-xl border bg-background/70 p-3 flex flex-col gap-2 hover:border-primary/60 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <div className="mt-0.5 text-primary shrink-0">{ICON[rec.kind]}</div>
          <div className="min-w-0">
            <div className="font-medium leading-tight">{rec.title}</div>
            {rec.topic?.subject ? (
              <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                {[rec.topic.subject, rec.topic.chapter].filter(Boolean).join(" · ")}
              </div>
            ) : null}
          </div>
        </div>
        <Badge
          variant={rec.priority === 1 ? "default" : rec.priority === 2 ? "secondary" : "outline"}
          className="shrink-0 text-[10px] uppercase tracking-wide"
        >
          P{rec.priority}
        </Badge>
      </div>
      <p className="text-xs text-muted-foreground leading-snug">{rec.reason}</p>
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <Clock className="h-3 w-3" /> {rec.estimated_minutes} min
        </div>
        <Button asChild size="sm" className="h-7 text-xs">
          <Link to={rec.cta.to}>{rec.cta.label}</Link>
        </Button>
      </div>
    </div>
  );
}
