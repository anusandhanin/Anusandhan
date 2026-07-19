import { useMemo, useState } from "react";
import { Route as RouteIcon } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";
import { buildGraphFromHub } from "../knowledge-graph/data";
import { useJourneys } from "./use-journey";
import { ChapterJourneyCard } from "./chapter-journey";

export function LearningJourneySection({ data }: { data: LearningHubData }) {
  const graph = useMemo(() => buildGraphFromHub(data), [data]);
  const journeys = useJourneys(graph);
  const [showAll, setShowAll] = useState(false);

  if (journeys.length === 0) return null;

  const ordered = [...journeys].sort((a, b) => {
    // active chapters (not yet mastered) first, then by completion desc
    const aDone = a.completion >= 100 ? 1 : 0;
    const bDone = b.completion >= 100 ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return b.completion - a.completion;
  });
  const visible = showAll ? ordered : ordered.slice(0, 6);

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2">
            <RouteIcon className="h-5 w-5 text-primary" /> Learning journey
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Every chapter — from first touch to mastery.
          </p>
        </div>
        {journeys.length > 6 && (
          <button
            onClick={() => setShowAll((v) => !v)}
            className="text-sm text-primary hover:underline"
          >
            {showAll ? "Show fewer" : `Show all ${journeys.length}`}
          </button>
        )}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {visible.map((j) => (
          <ChapterJourneyCard key={j.chapterId} journey={j} />
        ))}
      </div>
    </section>
  );
}
