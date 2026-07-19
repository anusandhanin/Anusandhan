import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Rocket,
  RefreshCw,
  Target,
  StickyNote,
  FileText,
} from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";
import { computeNextAction, type NextActionKind } from "./compute";

const ICONS: Record<NextActionKind, typeof Rocket> = {
  mock: Rocket,
  revise: RefreshCw,
  quiz: Target,
  flashcards: StickyNote,
  notes: FileText,
};

export function SmartNextActionSection({ data }: { data: LearningHubData }) {
  const action = useMemo(() => computeNextAction(data), [data]);
  const Icon = ICONS[action.kind];
  return (
    <section>
      <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] via-background to-background p-6 sm:p-7">
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-primary/20 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary inline-flex items-center justify-center shrink-0 animate-scale-in">
            <Icon className="h-7 w-7" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] uppercase tracking-wide text-primary/80 font-semibold">
              Next best action
            </div>
            <div className="text-xl sm:text-2xl font-semibold tracking-tight mt-0.5">
              {action.headline}
            </div>
            <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
              {action.reason}
            </p>
          </div>
          <Link
            to={action.ctaHref}
            className="shrink-0 h-11 px-5 rounded-full bg-primary text-primary-foreground text-sm font-medium inline-flex items-center gap-2 hover:bg-primary/90 hover:gap-3 transition-all shadow-sm"
          >
            {action.ctaLabel}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
