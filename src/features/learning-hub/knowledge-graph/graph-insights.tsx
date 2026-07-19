import { AlertTriangle, Clock, Link2, RefreshCw, TrendingUp, ArrowRight } from "lucide-react";
import type { GraphInsight, KnowledgeGraph } from "./types";

const ICONS = {
  weakest_branch: AlertTriangle,
  longest_untouched: Clock,
  most_connected: Link2,
  most_revised: RefreshCw,
  largest_improvement: TrendingUp,
} as const;

const TONES: Record<GraphInsight["kind"], string> = {
  weakest_branch: "text-red-600 bg-red-50 border-red-200/70 dark:bg-red-500/10 dark:border-red-500/30",
  longest_untouched: "text-amber-600 bg-amber-50 border-amber-200/70 dark:bg-amber-500/10 dark:border-amber-500/30",
  most_connected: "text-blue-600 bg-blue-50 border-blue-200/70 dark:bg-blue-500/10 dark:border-blue-500/30",
  most_revised: "text-purple-600 bg-purple-50 border-purple-200/70 dark:bg-purple-500/10 dark:border-purple-500/30",
  largest_improvement: "text-emerald-600 bg-emerald-50 border-emerald-200/70 dark:bg-emerald-500/10 dark:border-emerald-500/30",
};

export function GraphInsightsRow({
  insights,
  graph,
  onFocus,
}: {
  insights: GraphInsight[];
  graph: KnowledgeGraph;
  onFocus: (id: string) => void;
}) {
  if (!insights.length) return null;
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
      {insights.map((i) => {
        const Icon = ICONS[i.kind];
        const node = graph.byId.get(i.nodeId);
        return (
          <button
            key={i.id}
            onClick={() => onFocus(i.nodeId)}
            className={`text-left rounded-xl border p-3 hover:shadow-sm transition-all ${TONES[i.kind]}`}
          >
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide opacity-80">
              <Icon className="h-3.5 w-3.5" />
              {i.title}
            </div>
            <div className="mt-1 text-sm font-semibold leading-tight text-foreground">
              {node?.label ?? i.detail}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
              <span className="truncate">{i.detail}</span>
              <ArrowRight className="h-3 w-3 opacity-50 shrink-0" />
            </div>
          </button>
        );
      })}
    </div>
  );
}
