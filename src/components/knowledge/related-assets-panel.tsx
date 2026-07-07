// Phase 4.0b — Related Assets Panel.
//
// Drop-in "related content" surface for any asset/topic page. Given a subject
// or topic pivot, it fetches all connected assets via getTopicAssets() and
// renders them as an expandable, per-type card list plus a linear learning
// path. One-click navigation to each asset's route.

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Sparkles } from "lucide-react";
import { getTopicAssets, type AssetTypeKey } from "@/lib/knowledge-graph.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const TYPE_LABEL: Record<AssetTypeKey, string> = {
  note: "Notes",
  flashcards: "Flashcards",
  mindmap: "Mind Maps",
  quiz: "Quizzes",
  pyq: "PYQs",
  mock: "Mock Tests",
  revision_pack: "Revision Packs",
  raman_session: "Raman Sessions",
  raman_explanation: "Raman Explanations",
  formula_sheet: "Formula Sheets",
  cheat_sheet: "Cheat Sheets",
  summary: "Summaries",
  diagram: "Diagrams",
};

type Props = {
  subject?: string | null;
  topic?: string | null;
  excludeId?: string | null;
  title?: string;
  compact?: boolean;
};

export function RelatedAssetsPanel({ subject, topic, excludeId, title, compact }: Props) {
  const fetchTopic = useServerFn(getTopicAssets);
  const enabled = !!(subject || topic);

  const q = useQuery({
    queryKey: ["knowledge-topic", subject ?? null, topic ?? null, excludeId ?? null],
    enabled,
    staleTime: 60_000,
    queryFn: () => fetchTopic({ data: { subject, topic, exclude_id: excludeId, limit: 40 } }),
  });

  const bundle = q.data;
  const heading = useMemo(
    () => title ?? (topic ? `Related to ${topic}` : subject ? `Related in ${subject}` : "Related content"),
    [title, topic, subject],
  );

  if (!enabled) return null;

  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base font-medium">
          <span className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-muted-foreground" />
            {heading}
          </span>
          {bundle?.total ? (
            <Badge variant="secondary" className="font-normal">{bundle.total} assets</Badge>
          ) : null}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Learning path */}
        {bundle && bundle.path.some((p) => p.count > 0) && !compact && (
          <div className="rounded-lg border border-border/50 bg-muted/20 p-3">
            <div className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Suggested path</div>
            <ol className="flex flex-wrap items-center gap-1.5 text-sm">
              {bundle.path.map((step, i) => (
                <li key={step.key} className="flex items-center gap-1.5">
                  {step.first ? (
                    <Link
                      to={step.first.route_to}
                      className={`rounded-md px-2 py-1 transition ${
                        step.count > 0 ? "bg-background hover:bg-muted" : "text-muted-foreground/60"
                      }`}
                    >
                      {step.label}
                      {step.count > 1 && (
                        <span className="ml-1 text-xs text-muted-foreground">×{step.count}</span>
                      )}
                    </Link>
                  ) : (
                    <span className="rounded-md px-2 py-1 text-muted-foreground/50 line-through">
                      {step.label}
                    </span>
                  )}
                  {i < bundle.path.length - 1 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />}
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Buckets */}
        {q.isLoading && <div className="text-sm text-muted-foreground">Loading related content…</div>}
        {bundle && bundle.total === 0 && (
          <div className="text-sm text-muted-foreground">No related assets yet.</div>
        )}
        {bundle && (
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(bundle.buckets) as AssetTypeKey[]).map((k) => {
              const items = bundle.buckets[k] ?? [];
              if (!items.length) return null;
              return (
                <div key={k} className="rounded-lg border border-border/40 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {TYPE_LABEL[k] ?? k}
                    </div>
                    <span className="text-xs text-muted-foreground">{items.length}</span>
                  </div>
                  <ul className="space-y-1">
                    {items.slice(0, compact ? 3 : 5).map((a) => (
                      <li key={a.id}>
                        <Link
                          to={a.route_to}
                          className="group flex items-center justify-between rounded-md px-2 py-1 text-sm hover:bg-muted"
                        >
                          <span className="truncate">{a.title || "Untitled"}</span>
                          <ChevronRight className="ml-2 h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
