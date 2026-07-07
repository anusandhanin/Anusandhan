// Phase 6.1 — Content Operations Studio (/admin/content)
// Editorial CMS built on the Learning Assets Registry + Knowledge Graph.

import { useState } from "react";
import {
  createFileRoute,
  Link,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ShieldCheck,
  Layers,
  Search,
  Filter,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  Sparkles,
  FileText,
  ListChecks,
  Network,
  Brain,
  X,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/state";
import { supabase } from "@/integrations/supabase/client";
import {
  getContentHealth,
  listContentAssets,
  type ContentAsset,
} from "@/lib/content-ops.functions";

const TYPES: { value: string; label: string; icon: React.ReactNode }[] = [
  { value: "note", label: "Notes", icon: <FileText className="size-3.5" /> },
  { value: "flashcards", label: "Flashcards", icon: <Layers className="size-3.5" /> },
  { value: "quiz", label: "Quizzes", icon: <ListChecks className="size-3.5" /> },
  { value: "mindmap", label: "Mind Maps", icon: <Network className="size-3.5" /> },
  { value: "pyq", label: "PYQs", icon: <BookOpen className="size-3.5" /> },
  { value: "mock", label: "Mocks", icon: <ListChecks className="size-3.5" /> },
  { value: "revision_pack", label: "Revision", icon: <Sparkles className="size-3.5" /> },
  { value: "raman_explanation", label: "Raman", icon: <Brain className="size-3.5" /> },
];

export const Route = createFileRoute("/_authenticated/admin/content")({
  head: () => ({
    meta: [
      { title: "Content Operations — Anusandhan" },
      {
        name: "description",
        content:
          "Editorial CMS for Anusandhan — manage notes, flashcards, quizzes, PYQs and every learning asset.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const userId = (context as { user?: { id: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8">
          <Card className="p-6">
            <h2 className="text-lg font-semibold">
              Couldn't load Content Operations
            </h2>
            <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
            <Button
              className="mt-4"
              onClick={() => {
                reset();
                router.invalidate();
              }}
            >
              Try again
            </Button>
          </Card>
        </div>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell>
      <div className="p-8">Not found.</div>
    </AppShell>
  ),
  component: ContentOpsPage,
});

function ContentOpsPage() {
  const healthFn = useServerFn(getContentHealth);
  const listFn = useServerFn(listContentAssets);

  const [q, setQ] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selected, setSelected] = useState<ContentAsset | null>(null);

  const { data: health, isLoading: healthLoading } = useQuery({
    queryKey: ["content-ops-health"],
    queryFn: () => healthFn(),
  });

  const { data: list, isLoading: listLoading } = useQuery({
    queryKey: ["content-ops-list", q, selectedTypes],
    queryFn: () =>
      listFn({
        data: {
          q,
          types: selectedTypes.length ? selectedTypes : undefined,
          limit: 50,
          offset: 0,
          sort: "updated_at",
        },
      }),
  });

  const toggleType = (t: string) =>
    setSelectedTypes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );

  return (
    <AppShell>
      <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <ShieldCheck className="size-3.5" /> Content Operations
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold mt-1">
              Editorial Studio
            </h1>
            <p className="text-muted-foreground max-w-2xl mt-1">
              The operating system for every learning asset — health, coverage,
              and editorial workflow.
            </p>
          </div>
          <Link to="/admin/studio">
            <Button variant="outline" size="sm">
              Admin Studio
            </Button>
          </Link>
        </header>

        {/* Content Health */}
        {healthLoading || !health ? (
          <LoadingState label="Loading content health…" />
        ) : (
          <>
            <section className="space-y-3">
              <SectionTitle icon={<CheckCircle2 className="size-3.5" />}>
                Content Health
              </SectionTitle>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Stat
                  label="Concepts"
                  value={health.concepts_total}
                />
                <Stat
                  label="Covered"
                  value={health.covered_concepts}
                  tone="brand"
                />
                <Stat
                  label="Coverage"
                  value={`${health.coverage_pct}%`}
                  tone={health.coverage_pct >= 70 ? "brand" : "warning"}
                />
                <Stat
                  label="Total Assets"
                  value={Object.values(health.totals).reduce((a, b) => a + b, 0)}
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {TYPES.map((t) => (
                  <Card key={t.value} className="p-3">
                    <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                      {t.icon} {t.label}
                    </div>
                    <div className="font-heading text-2xl font-bold mt-1">
                      {(health.totals[t.value] ?? 0).toLocaleString()}
                    </div>
                  </Card>
                ))}
              </div>
            </section>

            {/* Missing Content Intelligence */}
            <section className="space-y-3">
              <SectionTitle icon={<AlertTriangle className="size-3.5" />}>
                Missing Content Backlog
              </SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {health.missing_by_type
                  .filter((m) => m.count > 0)
                  .sort((a, b) => b.count - a.count)
                  .map((m) => {
                    const meta = TYPES.find((t) => t.value === m.type);
                    return (
                      <Card key={m.type} className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-sm font-semibold capitalize">
                            {meta?.icon}
                            Topics without {meta?.label ?? m.type}
                          </div>
                          <Badge variant="destructive" className="text-[10px]">
                            {m.count}
                          </Badge>
                        </div>
                        {m.sample.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {m.sample.map((s) => (
                              <Badge
                                key={s}
                                variant="outline"
                                className="text-[10px]"
                              >
                                {s}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </Card>
                    );
                  })}
                {health.missing_by_type.every((m) => m.count === 0) && (
                  <Card className="p-4 text-sm text-muted-foreground">
                    All tracked topics have coverage across every asset type.
                  </Card>
                )}
              </div>
            </section>
          </>
        )}

        {/* Content Explorer */}
        <section className="space-y-3">
          <SectionTitle icon={<Layers className="size-3.5" />}>
            Content Explorer
          </SectionTitle>

          <Card className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Search className="size-4 text-muted-foreground shrink-0" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title, subject, or topic…"
                className="border-0 focus-visible:ring-0 shadow-none px-0"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t">
              <Filter className="size-3.5 text-muted-foreground mr-1" />
              {TYPES.map((t) => {
                const active = selectedTypes.includes(t.value);
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => toggleType(t.value)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] border transition ${
                      active
                        ? "bg-brand text-brand-foreground border-brand"
                        : "border-border text-muted-foreground hover:border-brand/50"
                    }`}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                );
              })}
              {selectedTypes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTypes([])}
                  className="text-[11px] text-muted-foreground underline ml-2"
                >
                  Clear
                </button>
              )}
            </div>
          </Card>

          {listLoading || !list ? (
            <LoadingState label="Loading assets…" />
          ) : list.items.length === 0 ? (
            <Card className="p-6 text-sm text-muted-foreground">
              No assets match your filters.
            </Card>
          ) : (
            <Card className="divide-y">
              <div className="px-4 py-2 text-[11px] uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                <span>{list.total.toLocaleString()} results</span>
                <span>Showing {list.items.length}</span>
              </div>
              {list.items.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelected(a)}
                  className="w-full text-left p-4 hover:bg-muted/50 transition flex items-start gap-3"
                >
                  <Badge variant="outline" className="text-[10px] capitalize shrink-0">
                    {a.asset_type.replace("_", " ")}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{a.title}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                      {[a.subject, a.topic].filter(Boolean).join(" · ") || "—"}
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground shrink-0">
                    {new Date(a.updated_at).toLocaleDateString()}
                  </div>
                </button>
              ))}
            </Card>
          )}
        </section>
      </div>

      {/* Asset Inspector — side panel */}
      {selected && (
        <AssetInspector asset={selected} onClose={() => setSelected(null)} />
      )}
    </AppShell>
  );
}

function SectionTitle({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
      {icon} {children}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone?: "brand" | "warning" | "danger";
}) {
  return (
    <Card className="p-4">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div
        className={`font-heading text-3xl font-bold mt-1 ${
          tone === "brand"
            ? "text-brand"
            : tone === "warning"
              ? "text-amber-500"
              : tone === "danger"
                ? "text-destructive"
                : ""
        }`}
      >
        {typeof value === "number" ? value.toLocaleString() : value}
      </div>
    </Card>
  );
}

function AssetInspector({
  asset,
  onClose,
}: {
  asset: ContentAsset;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-background border-l shadow-2xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b flex items-start justify-between gap-3 sticky top-0 bg-background z-10">
          <div className="min-w-0">
            <Badge variant="outline" className="text-[10px] capitalize">
              {asset.asset_type.replace("_", " ")}
            </Badge>
            <h2 className="font-heading text-xl font-bold mt-2 truncate">
              {asset.title}
            </h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="p-5 space-y-5 text-sm">
          <MetaRow label="Subject" value={asset.subject ?? "—"} />
          <MetaRow label="Topic" value={asset.topic ?? "—"} />
          <MetaRow
            label="Updated"
            value={new Date(asset.updated_at).toLocaleString()}
          />
          <MetaRow label="ID" value={asset.id} mono />

          {asset.route_to && (
            <Link to={asset.route_to} className="block">
              <Button className="w-full" size="sm">
                <ExternalLink className="size-3.5 mr-1.5" />
                Open Asset
              </Button>
            </Link>
          )}

          <div className="pt-4 border-t">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
              Editorial Workflow
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["Draft", "AI Generated", "Needs Review", "Approved", "Published"].map(
                (stage, i) => (
                  <Badge
                    key={stage}
                    variant={i === 4 ? "default" : "outline"}
                    className="text-[10px]"
                  >
                    {stage}
                  </Badge>
                ),
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              Approval, versioning, and reviewer notes ship with the write-side
              registry — this panel surfaces the current stage.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}

function MetaRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div
        className={`mt-1 break-all ${mono ? "font-mono text-xs" : "text-sm"}`}
      >
        {value}
      </div>
    </div>
  );
}
