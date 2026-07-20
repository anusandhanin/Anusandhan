/**
 * Mind Maps V3 — Node Inspector.
 *
 * Premium tabbed side panel that becomes the primary place for detailed
 * information about a selected node. Content is delegated: the parent
 * supplies the data slices for each tab (memory, sources, related,
 * history, suggestions) — this file only owns layout, tabs, and a11y.
 */
import * as React from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Circle, BookOpen, LinkIcon, Sparkles, History, Wand2, Gauge } from "lucide-react";
import type { MasteryTier, NodeMemory, NodeSource, NodeBadge } from "@/lib/mind-maps/v3/types";
import { QuickActionsGrid } from "./quick-actions";
import type { HubContext } from "@/lib/mind-maps/v3/hub-links";

const TIER_META: Record<MasteryTier, { label: string; tone: string }> = {
  mastered:  { label: "Mastered",  tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  review:    { label: "Review",    tone: "bg-sky-50 text-sky-800 border-sky-200" },
  weak:      { label: "Weak",      tone: "bg-amber-50 text-amber-900 border-amber-200" },
  forgotten: { label: "Forgotten", tone: "bg-rose-50 text-rose-800 border-rose-200" },
  unseen:    { label: "Unseen",    tone: "bg-muted text-muted-foreground border-border/60" },
};

export interface InspectorHistoryEntry {
  at: number;
  label: string;
}
export interface InspectorSuggestion {
  id: string;
  label: string;
  intent: string;
}

export interface NodeInspectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nodeId: string | null;
  nodeTitle: string;
  breadcrumb: string[];
  tier: MasteryTier;
  memory?: NodeMemory;
  sources?: NodeSource[];
  badges?: NodeBadge[];
  related?: { id: string; title: string; relation: string }[];
  history?: InspectorHistoryEntry[];
  suggestions?: InspectorSuggestion[];
  hubContext: HubContext;
  onSuggestion?: (s: InspectorSuggestion) => void;
  onRelated?: (nodeId: string) => void;
}

export function NodeInspector({
  open, onOpenChange, nodeId, nodeTitle, breadcrumb, tier, memory, sources = [],
  badges = [], related = [], history = [], suggestions = [], hubContext,
  onSuggestion, onRelated,
}: NodeInspectorProps) {
  return (
    <Sheet open={open && !!nodeId} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg p-0 flex flex-col bg-[hsl(45_50%_98%)]">
        <SheetHeader className="px-6 pt-6 pb-3 border-b border-border/60">
          {breadcrumb.length > 0 && (
            <nav aria-label="Breadcrumb" className="text-[11px] text-muted-foreground truncate mb-1">
              {breadcrumb.join(" › ")}
            </nav>
          )}
          <SheetTitle className="text-xl font-semibold leading-tight">
            {nodeTitle}
          </SheetTitle>
          <SheetDescription className="flex flex-wrap items-center gap-1.5 pt-1">
            <Badge variant="outline" className={TIER_META[tier].tone}>
              <Circle className="h-2 w-2 mr-1 fill-current" aria-hidden />
              {TIER_META[tier].label}
            </Badge>
            {badges.map((b) => (
              <Badge key={b} variant="secondary" className="text-[10px]">
                {b.replace(/-/g, " ")}
              </Badge>
            ))}
          </SheetDescription>
        </SheetHeader>

        <Tabs defaultValue="overview" className="flex-1 flex flex-col min-h-0">
          <TabsList className="mx-4 mt-3 justify-start overflow-x-auto flex-wrap h-auto">
            <TabsTrigger value="overview" className="gap-1"><BookOpen className="h-3.5 w-3.5" /> Overview</TabsTrigger>
            <TabsTrigger value="mastery"  className="gap-1"><Gauge      className="h-3.5 w-3.5" /> Mastery</TabsTrigger>
            <TabsTrigger value="sources"  className="gap-1"><LinkIcon   className="h-3.5 w-3.5" /> Sources</TabsTrigger>
            <TabsTrigger value="related"  className="gap-1"><Wand2      className="h-3.5 w-3.5" /> Related</TabsTrigger>
            <TabsTrigger value="actions"  className="gap-1"><Sparkles   className="h-3.5 w-3.5" /> Actions</TabsTrigger>
            <TabsTrigger value="history"  className="gap-1"><History    className="h-3.5 w-3.5" /> History</TabsTrigger>
            <TabsTrigger value="suggest"  className="gap-1"><Sparkles   className="h-3.5 w-3.5" /> AI</TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1">
            <div className="p-4">
              <TabsContent value="overview" className="mt-0">
                <p className="text-sm text-foreground/85 leading-relaxed">
                  {nodeTitle} sits {breadcrumb.length
                    ? `under ${breadcrumb[breadcrumb.length - 1]}`
                    : "at the root of this map"}.
                  Use the tabs above to inspect your grasp of it, its sources, and related concepts —
                  or jump straight into a study action.
                </p>
              </TabsContent>

              <TabsContent value="mastery" className="mt-0 space-y-3">
                <StatRow label="Tier" value={TIER_META[tier].label} />
                {memory?.lastRevisedAt && (
                  <StatRow label="Last revised" value={new Date(memory.lastRevisedAt).toLocaleDateString()} />
                )}
                {memory?.lastOpenedAt && (
                  <StatRow label="Last opened" value={new Date(memory.lastOpenedAt).toLocaleDateString()} />
                )}
                {typeof memory?.opens === "number" && (
                  <StatRow label="Opens" value={String(memory.opens)} />
                )}
                {memory?.reviewDueAt && (
                  <StatRow label="Next review" value={new Date(memory.reviewDueAt).toLocaleDateString()} />
                )}
              </TabsContent>

              <TabsContent value="sources" className="mt-0">
                {sources.length === 0 ? (
                  <EmptyState text="No sources linked yet." />
                ) : (
                  <ul className="space-y-2">
                    {sources.map((s, i) => (
                      <li key={i} className="text-sm text-foreground/85 rounded-lg border border-border/50 bg-card px-3 py-2">
                        <span className="font-medium capitalize">{s.kind}</span>
                        {"title" in s && s.title ? ` · ${s.title}` : ""}
                        {"section" in s && s.section ? ` · ${s.section}` : ""}
                        {"page" in s && s.page ? ` · p.${s.page}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>

              <TabsContent value="related" className="mt-0">
                {related.length === 0 ? (
                  <EmptyState text="No related concepts detected yet." />
                ) : (
                  <ul className="space-y-1.5">
                    {related.map((r) => (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => onRelated?.(r.id)}
                          className="w-full text-left rounded-lg border border-border/50 bg-card px-3 py-2 hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <div className="text-sm font-medium">{r.title}</div>
                          <div className="text-[11px] text-muted-foreground">{r.relation}</div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>

              <TabsContent value="actions" className="mt-0">
                <QuickActionsGrid context={hubContext} />
              </TabsContent>

              <TabsContent value="history" className="mt-0">
                {history.length === 0 ? (
                  <EmptyState text="No revision history yet." />
                ) : (
                  <ol className="space-y-2">
                    {history.map((h, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
                        <div className="flex-1">
                          <div className="text-foreground/90">{h.label}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {new Date(h.at).toLocaleString()}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </TabsContent>

              <TabsContent value="suggest" className="mt-0">
                {suggestions.length === 0 ? (
                  <EmptyState text="Raman has no suggestions for this node right now." />
                ) : (
                  <ul className="space-y-2">
                    {suggestions.map((s) => (
                      <li key={s.id}>
                        <Button
                          variant="outline"
                          className="w-full justify-start h-auto py-2 text-left"
                          onClick={() => onSuggestion?.(s)}
                        >
                          <Sparkles className="h-3.5 w-3.5 mr-2 shrink-0" aria-hidden />
                          <span className="text-sm">{s.label}</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>
            </div>
          </ScrollArea>

          <Separator />
          <div className="px-4 py-3 text-[11px] text-muted-foreground">
            Node ID: <span className="font-mono">{nodeId}</span>
          </div>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border/50 bg-card px-3 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="text-sm text-muted-foreground rounded-lg border border-dashed border-border/60 px-3 py-6 text-center">
      {text}
    </div>
  );
}
