import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Sparkles, AlertTriangle, Info, TrendingUp, Lightbulb, ArrowRight } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";
import { computeRamanIntel, type RamanIntel } from "./compute";

const TONE: Record<
  RamanIntel["tone"],
  { border: string; bg: string; icon: typeof Sparkles; iconClass: string }
> = {
  warning: {
    border: "border-amber-500/25",
    bg: "bg-gradient-to-br from-amber-500/10 to-transparent",
    icon: AlertTriangle,
    iconClass: "text-amber-600",
  },
  info: {
    border: "border-blue-500/25",
    bg: "bg-gradient-to-br from-blue-500/10 to-transparent",
    icon: Info,
    iconClass: "text-blue-600",
  },
  positive: {
    border: "border-emerald-500/25",
    bg: "bg-gradient-to-br from-emerald-500/10 to-transparent",
    icon: TrendingUp,
    iconClass: "text-emerald-600",
  },
  insight: {
    border: "border-primary/25",
    bg: "bg-gradient-to-br from-primary/10 to-transparent",
    icon: Lightbulb,
    iconClass: "text-primary",
  },
};

export function RamanIntelligenceSection({ data }: { data: LearningHubData }) {
  const intel = useMemo(() => computeRamanIntel(data), [data]);
  if (intel.length === 0) return null;
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" /> Raman reads your data
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Specific observations from your last {data.overview.total_events} events.
        </p>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        {intel.map((i) => {
          const t = TONE[i.tone];
          const Icon = t.icon;
          return (
            <div
              key={i.id}
              className={`rounded-2xl border p-5 ${t.border} ${t.bg} transition-all hover:shadow-sm animate-fade-in`}
            >
              <div className="flex items-start gap-3">
                <div className={`shrink-0 mt-0.5 h-8 w-8 rounded-full bg-background/70 inline-flex items-center justify-center ${t.iconClass}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold leading-snug">{i.headline}</div>
                  <p className="text-sm text-muted-foreground mt-1">{i.body}</p>
                  <Link
                    to={i.ctaHref}
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:gap-2 transition-all"
                  >
                    {i.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
