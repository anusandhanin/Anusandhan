/**
 * Mind Maps V3 — Compare Maps panel + Merge Maps action.
 *
 * Pure UI: given two candidate maps, the parent supplies a picker for
 * Map A and Map B (or the caller can wire the built-in <select>). We
 * compute shared/unique/conflicting concepts and display the overlap
 * percentage. The Merge button is delegated — the caller decides where
 * the merged map goes and whether to save it as a new map.
 */
import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Layers, GitMerge, Circle, ArrowLeftRight, AlertTriangle } from "lucide-react";
import { compareMaps, mergeMaps, type GraphNode } from "@/lib/mind-maps/v3/graph";
import { overlapPercent, conflictingPairs } from "@/lib/mind-maps/v3/diff";

export interface CompareMergePanelProps {
  candidates: { id: string; title: string; root: GraphNode }[];
  defaultAId?: string;
  defaultBId?: string;
  onMerge?: (mergedTitle: string, merged: GraphNode) => void;
}

export function CompareMergePanel({
  candidates, defaultAId, defaultBId, onMerge,
}: CompareMergePanelProps) {
  const first = candidates[0]?.id;
  const second = candidates[1]?.id ?? first;
  const [aId, setAId] = React.useState<string | undefined>(defaultAId ?? first);
  const [bId, setBId] = React.useState<string | undefined>(defaultBId ?? second);

  const a = candidates.find((c) => c.id === aId);
  const b = candidates.find((c) => c.id === bId);
  const sameMap = a && b && a.id === b.id;

  const result = React.useMemo(() => {
    if (!a || !b || sameMap) return null;
    const cmp = compareMaps(a.root, b.root);
    const conflicts = conflictingPairs(cmp.shared);
    const overlap = overlapPercent(a.root, b.root);
    return { ...cmp, conflicts, overlap };
  }, [a, b, sameMap]);

  const handleMerge = () => {
    if (!a || !b || sameMap) return;
    const title = `${a.title} + ${b.title}`;
    const merged = mergeMaps(a.root, b.root, title);
    onMerge?.(title, merged);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-center">
        <MapPicker label="Map A" value={aId} onChange={setAId} candidates={candidates} />
        <div className="flex items-center justify-center text-muted-foreground">
          <ArrowLeftRight className="h-4 w-4" aria-hidden />
        </div>
        <MapPicker label="Map B" value={bId} onChange={setBId} candidates={candidates} />
      </div>

      {sameMap && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground rounded-lg border border-dashed border-border/70 px-3 py-2">
          <AlertTriangle className="h-4 w-4" aria-hidden />
          Pick two different maps to compare.
        </div>
      )}

      {result && (
        <>
          <Card className="border-border/60">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between text-sm font-semibold">
                Overlap
                <span className="tabular-nums text-base font-bold">{result.overlap}%</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Progress value={result.overlap} className="h-2" aria-label={`Overlap ${result.overlap} percent`} />
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <CategoryCard
              tone="emerald"
              icon={Circle}
              title="Shared concepts"
              count={result.shared.length}
              items={result.shared.map((s) => s.a.title)}
            />
            <CategoryCard
              tone="amber"
              icon={AlertTriangle}
              title="Conflicting concepts"
              count={result.conflicts.length}
              items={result.conflicts.map((s) => s.a.title)}
            />
            <CategoryCard
              tone="sky"
              icon={Layers}
              title="Unique concepts"
              count={result.onlyA.length + result.onlyB.length}
              items={[
                ...result.onlyA.map((n) => `${n.title} · A`),
                ...result.onlyB.map((n) => `${n.title} · B`),
              ]}
            />
          </div>

          <Separator />

          <div className="flex flex-wrap items-center gap-2 justify-between">
            <p className="text-xs text-muted-foreground">
              Merge builds a new map that combines A and B, deduping shared branches.
              Both originals stay untouched.
            </p>
            <Button size="sm" onClick={handleMerge} className="gap-1.5">
              <GitMerge className="h-4 w-4" aria-hidden />
              Merge into new map
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function MapPicker({
  label, value, onChange, candidates,
}: {
  label: string;
  value: string | undefined;
  onChange: (id: string) => void;
  candidates: { id: string; title: string }[];
}) {
  const id = React.useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
      >
        {candidates.map((c) => (
          <option key={c.id} value={c.id}>{c.title}</option>
        ))}
      </select>
    </div>
  );
}

const TONE_CLASSES: Record<"emerald" | "amber" | "sky", { border: string; head: string; badge: string }> = {
  emerald: { border: "border-emerald-200/70", head: "text-emerald-800", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  amber:   { border: "border-amber-200/70",   head: "text-amber-900",  badge: "bg-amber-50 text-amber-900 border-amber-200" },
  sky:     { border: "border-sky-200/70",     head: "text-sky-900",    badge: "bg-sky-50 text-sky-900 border-sky-200" },
};

function CategoryCard({
  tone, icon: Icon, title, count, items,
}: {
  tone: "emerald" | "amber" | "sky";
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  count: number;
  items: string[];
}) {
  const t = TONE_CLASSES[tone];
  return (
    <Card className={`bg-card ${t.border}`}>
      <CardHeader className="pb-2">
        <CardTitle className={`flex items-center gap-2 text-sm font-semibold ${t.head}`}>
          <Icon className="h-4 w-4" aria-hidden />
          {title}
          <Badge variant="outline" className={`ml-auto ${t.badge}`}>{count}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground">None.</p>
        ) : (
          <ScrollArea className="max-h-40">
            <ul className="space-y-1">
              {items.slice(0, 40).map((it, i) => (
                <li key={`${it}-${i}`} className="text-xs text-foreground/85 truncate">{it}</li>
              ))}
              {items.length > 40 && (
                <li className="text-[11px] text-muted-foreground pt-1">+{items.length - 40} more</li>
              )}
            </ul>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
