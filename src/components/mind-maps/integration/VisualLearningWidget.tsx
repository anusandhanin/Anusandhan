/**
 * Home Dashboard — "Visual Learning" widget.
 *
 * Compact-only mind-maps discovery surface. Reads the integration
 * registry (no network, no editor bundle) and renders up to three
 * cards: Continue / Revision Due / Weakest, plus a link to the studio.
 */
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Network, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  recentMaps,
  revisionDueMaps,
  weakestMap,
  totalMapsCreated,
} from "@/lib/mind-maps/integration";
import { MindMapPreviewCard } from "./MindMapPreviewCard";

export function VisualLearningWidget({ className }: { className?: string }) {
  const { latest, due, weakest, total } = useMemo(() => {
    return {
      latest: recentMaps(1)[0] ?? null,
      due: revisionDueMaps(2),
      weakest: weakestMap(),
      total: totalMapsCreated(),
    };
  }, []);

  const hasAny = total > 0;

  return (
    <section
      className={cn(
        "rounded-2xl border border-border/60 bg-background/60 p-4",
        className,
      )}
      aria-labelledby="visual-learning-heading"
    >
      <header className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Network className="h-4 w-4 text-foreground/70" aria-hidden />
          <h3
            id="visual-learning-heading"
            className="text-sm font-semibold text-foreground"
          >
            Visual Learning
          </h3>
        </div>
        <Link
          to="/mind-maps"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Open studio <ArrowRight className="h-3 w-3" aria-hidden />
        </Link>
      </header>

      {!hasAny ? (
        <p className="text-sm text-muted-foreground">
          No mind maps yet. Turn a chapter or a note into a map in one click.
        </p>
      ) : (
        <div className="grid gap-2">
          {latest && (
            <MindMapPreviewCard
              summary={latest}
              context={{ sourceSurface: "dashboard" }}
              compact
            />
          )}
          {weakest && weakest.mapId !== latest?.mapId && (
            <MindMapPreviewCard
              summary={weakest}
              context={{ sourceSurface: "dashboard" }}
              compact
            />
          )}
          {due
            .filter((m) => m.mapId !== latest?.mapId && m.mapId !== weakest?.mapId)
            .slice(0, 1)
            .map((m) => (
              <MindMapPreviewCard
                key={m.mapId}
                summary={m}
                context={{ sourceSurface: "dashboard" }}
                compact
              />
            ))}
          <p className="mt-1 text-[11px] text-muted-foreground">
            {total} map{total === 1 ? "" : "s"} created
          </p>
        </div>
      )}
    </section>
  );
}
