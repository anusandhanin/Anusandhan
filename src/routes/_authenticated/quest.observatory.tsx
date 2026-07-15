/**
 * Raman Quest — Observatory route.
 *
 * Long-term mastery view. Reads existing attempts + quests via the
 * `listQuests` server fn and derives constellations client-side.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { listQuests } from "@/lib/quest/quest.functions";
import type { QuestAttempt, QuestDefinition } from "@/lib/quest/types";
import { StarMap } from "@/components/quest/observatory/star-map";
import { ErrorState, ThemedLoader, classifyError } from "@/components/system";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/quest/observatory")({
  head: () => ({ meta: [
    { title: "Observatory — Raman Quest" },
    { name: "description", content: "Every concept you've mastered becomes a star. Watch your subjects form constellations over time." },
  ] }),
  component: ObservatoryPage,
});

function ObservatoryPage() {
  const list = useServerFn(listQuests);
  const [data, setData] = useState<{ quests: QuestDefinition[]; attempts: QuestAttempt[] } | null>(null);
  const [err, setErr] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setErr(null);
    try { setData(await list({})); }
    catch (e) { setErr(e as Error); }
    finally { setLoading(false); }
  }, [list]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-4">
      <Button asChild variant="ghost" size="sm" className="w-fit">
        <Link to="/quest"><ArrowLeft className="size-4 mr-1" aria-hidden /> Back to Quest Hub</Link>
      </Button>
      {loading && <ThemedLoader kind="notebook" label="Charting your constellations" />}
      {err && <ErrorState kind={classifyError(err)} title="Observatory couldn't load" body={err.message} onRetry={load} />}
      {data && <StarMap quests={data.quests} attempts={data.attempts} />}
    </div>
  );
}
