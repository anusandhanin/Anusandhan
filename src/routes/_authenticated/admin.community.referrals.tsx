import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  BarChart3,
  Check,
  Radio,
  ShieldAlert,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import {
  AppButton,
  AppCard,
  AppEmptyState,
  AppPageHeader,
  AppSection,
  AppSkeleton,
} from "@/components/app/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  adminListFraudQueue,
  adminOverview,
  adminResolveFraud,
  adminTopReferrers,
} from "@/lib/referrals.functions";
import { adminListCampaigns } from "@/lib/seasons.functions";
import { listCommunities } from "@/lib/community.functions";

export const Route = createFileRoute("/_authenticated/admin/community/referrals")({
  head: () => ({ meta: [{ title: "Growth & Community — Admin" }] }),
  component: AdminReferralsPage,
});

type Row = Record<string, unknown>;

function AdminReferralsPage() {
  const qc = useQueryClient();
  const fetchOverview = useServerFn(adminOverview);
  const fetchQueue = useServerFn(adminListFraudQueue);
  const fetchTop = useServerFn(adminTopReferrers);
  const fetchCampaigns = useServerFn(adminListCampaigns);
  const fetchCommunities = useServerFn(listCommunities);
  const resolve = useServerFn(adminResolveFraud);

  const overviewQ = useQuery({
    queryKey: ["admin", "referrals", "overview"],
    queryFn: () => fetchOverview(),
  });
  const queueQ = useQuery({
    queryKey: ["admin", "referrals", "queue"],
    queryFn: () => fetchQueue({ data: { limit: 50 } }),
  });
  const topQ = useQuery({
    queryKey: ["admin", "referrals", "top"],
    queryFn: () => fetchTop({ data: { limit: 20 } }),
  });
  const campaignsQ = useQuery({
    queryKey: ["admin", "referrals", "campaigns"],
    queryFn: () => fetchCampaigns(),
  });
  const communitiesQ = useQuery({
    queryKey: ["admin", "referrals", "communities"],
    queryFn: () => fetchCommunities({ data: { limit: 100 } }),
  });

  const resolveM = useMutation({
    mutationFn: (v: { id: string; approve: boolean }) => resolve({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(v.approve ? "Approved" : "Rejected");
      qc.invalidateQueries({ queryKey: ["admin", "referrals"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const exportJson = (name: string, rows: unknown) => {
    const blob = new Blob([JSON.stringify(rows, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8 md:py-10">
        <AppPageHeader
          title="Growth & Community"
          subtitle="Referrals, ambassadors, communities, campaigns and fraud review."
        />

        <Tabs defaultValue="overview" className="mt-6">
          <TabsList className="flex flex-wrap">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="fraud">Fraud</TabsTrigger>
            <TabsTrigger value="top">Ambassadors</TabsTrigger>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger value="communities">Communities</TabsTrigger>
            <TabsTrigger value="attribution">Attribution</TabsTrigger>
            <TabsTrigger value="channels">Share channels</TabsTrigger>
            <TabsTrigger value="landing">Landing</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
            <TabsTrigger value="exports">Exports</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6">
            <AppSection title="Overview">
              {overviewQ.isLoading || !overviewQ.data ? (
                <div className="grid gap-3 md:grid-cols-4">
                  <AppSkeleton className="h-24" />
                  <AppSkeleton className="h-24" />
                  <AppSkeleton className="h-24" />
                  <AppSkeleton className="h-24" />
                </div>
              ) : (
                <>
                  <div className="grid gap-3 md:grid-cols-4">
                    <Metric label="Invites" value={overviewQ.data.totals.invites} />
                    <Metric label="Rewards granted" value={overviewQ.data.totals.rewards} />
                    <Metric
                      label="Pending fraud"
                      value={overviewQ.data.totals.pendingFraud}
                      tone={overviewQ.data.totals.pendingFraud > 0 ? "warn" : undefined}
                    />
                    <Metric label="Season" value={overviewQ.data.seasonKey} isText />
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-5">
                    {Object.entries(overviewQ.data.funnel).map(([k, v]) => (
                      <FunnelStep key={k} label={k} value={v as number} />
                    ))}
                  </div>
                </>
              )}
            </AppSection>
          </TabsContent>

          <TabsContent value="fraud" className="mt-6">
            <AppSection title="Fraud queue">
              {queueQ.isLoading ? (
                <AppSkeleton className="h-32" />
              ) : (queueQ.data ?? []).length === 0 ? (
                <AppEmptyState
                  title="Queue clear"
                  description="No pending fraud cases."
                  icon={<ShieldAlert className="h-5 w-5" />}
                />
              ) : (
                <div className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card">
                  {(queueQ.data ?? []).map((row: Row) => (
                    <div
                      key={row.id as string}
                      className="flex items-start justify-between gap-4 px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="flex items-center gap-2 font-medium text-foreground">
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                          Score {Number(row.score).toFixed(2)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {((row.reasons as string[] | undefined) ?? []).join(" · ") ||
                            "no specific reasons"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Ref {String(row.referral_id).slice(0, 8)}… •{" "}
                          {new Date(row.created_at as string).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <AppButton
                          size="sm"
                          variant="outline"
                          disabled={resolveM.isPending}
                          onClick={() =>
                            resolveM.mutate({ id: row.id as string, approve: true })
                          }
                        >
                          <Check className="mr-1 h-4 w-4" /> Approve
                        </AppButton>
                        <AppButton
                          size="sm"
                          variant="outline"
                          disabled={resolveM.isPending}
                          onClick={() =>
                            resolveM.mutate({ id: row.id as string, approve: false })
                          }
                        >
                          <X className="mr-1 h-4 w-4" /> Reject
                        </AppButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </AppSection>
          </TabsContent>

          <TabsContent value="top" className="mt-6">
            <AppSection title="Top referrers">
              {topQ.isLoading ? (
                <AppSkeleton className="h-32" />
              ) : (topQ.data ?? []).length === 0 ? (
                <AppEmptyState
                  title="No data yet"
                  description="Once learners refer friends they'll show up here."
                  icon={<Users className="h-5 w-5" />}
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2">User</th>
                        <th className="px-4 py-2">Level</th>
                        <th className="px-4 py-2 text-right">Qualified</th>
                        <th className="px-4 py-2 text-right">Rewarded</th>
                        <th className="px-4 py-2 text-right">Premium days</th>
                        <th className="px-4 py-2 text-right">AI credits</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(topQ.data ?? []).map((row: Row) => (
                        <tr key={row.user_id as string} className="border-t border-border/60">
                          <td className="px-4 py-2 font-mono text-xs text-foreground">
                            {String(row.user_id).slice(0, 8)}…
                          </td>
                          <td className="px-4 py-2 text-muted-foreground">
                            {String(row.current_level ?? "")}
                          </td>
                          <td className="px-4 py-2 text-right text-foreground">
                            {String(row.qualified ?? 0)}
                          </td>
                          <td className="px-4 py-2 text-right text-muted-foreground">
                            {String(row.rewarded ?? 0)}
                          </td>
                          <td className="px-4 py-2 text-right text-muted-foreground">
                            {String(row.premium_days_earned ?? 0)}
                          </td>
                          <td className="px-4 py-2 text-right text-muted-foreground">
                            {String(row.ai_credits_earned ?? 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AppSection>
          </TabsContent>

          <TabsContent value="campaigns" className="mt-6">
            <AppSection
              title="Campaigns & seasons"
              action={
                campaignsQ.data ? (
                  <AppButton
                    size="sm"
                    variant="outline"
                    onClick={() => exportJson("campaigns", campaignsQ.data)}
                  >
                    Export JSON
                  </AppButton>
                ) : null
              }
            >
              {campaignsQ.isLoading ? (
                <AppSkeleton className="h-32" />
              ) : (campaignsQ.data ?? []).length === 0 ? (
                <AppEmptyState
                  title="No campaigns"
                  description="Create a campaign in the database to activate a season."
                  icon={<Sparkles className="h-5 w-5" />}
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2">Key</th>
                        <th className="px-4 py-2">Name</th>
                        <th className="px-4 py-2">Active</th>
                        <th className="px-4 py-2">Season</th>
                        <th className="px-4 py-2 text-right">Multiplier</th>
                        <th className="px-4 py-2">Ends</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(campaignsQ.data ?? []).map((c) => (
                        <tr key={c.key} className="border-t border-border/60">
                          <td className="px-4 py-2 font-mono text-xs">{c.key}</td>
                          <td className="px-4 py-2">{c.name}</td>
                          <td className="px-4 py-2">
                            {c.active ? (
                              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                                Active
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-muted-foreground">
                            {c.season_key ?? "—"}
                          </td>
                          <td className="px-4 py-2 text-right">
                            {c.reward_multiplier ? `${c.reward_multiplier}×` : "1×"}
                          </td>
                          <td className="px-4 py-2 text-muted-foreground">
                            {c.ends_at
                              ? new Date(c.ends_at).toLocaleDateString()
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AppSection>
          </TabsContent>

          <TabsContent value="communities" className="mt-6">
            <AppSection
              title="Communities"
              action={
                communitiesQ.data ? (
                  <AppButton
                    size="sm"
                    variant="outline"
                    onClick={() => exportJson("communities", communitiesQ.data)}
                  >
                    Export JSON
                  </AppButton>
                ) : null
              }
            >
              {communitiesQ.isLoading ? (
                <AppSkeleton className="h-32" />
              ) : (communitiesQ.data ?? []).length === 0 ? (
                <AppEmptyState
                  title="No communities yet"
                  description="Communities appear as students fill out institution / city / state."
                  icon={<Users className="h-5 w-5" />}
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2">Kind</th>
                        <th className="px-4 py-2">Name</th>
                        <th className="px-4 py-2">Slug</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(communitiesQ.data ?? []).map((c) => (
                        <tr key={c.id} className="border-t border-border/60">
                          <td className="px-4 py-2 text-xs uppercase tracking-wide text-muted-foreground">
                            {c.kind}
                          </td>
                          <td className="px-4 py-2">{c.name}</td>
                          <td className="px-4 py-2 font-mono text-xs text-muted-foreground">
                            {c.slug}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </AppSection>
          </TabsContent>

          <TabsContent value="attribution" className="mt-6">
            <ComingSoonPanel
              icon={Radio}
              title="Attribution explorer"
              description="Landing conversions and first-touch attribution by referral code and share channel."
            />
          </TabsContent>
          <TabsContent value="channels" className="mt-6">
            <ComingSoonPanel
              icon={BarChart3}
              title="Share channel analytics"
              description="Best-performing share channels by clicks, signups and qualified conversions."
            />
          </TabsContent>
          <TabsContent value="landing" className="mt-6">
            <ComingSoonPanel
              icon={Sparkles}
              title="Landing page conversion"
              description="Views, clicks and conversion rate per referral landing page."
            />
          </TabsContent>
          <TabsContent value="trends" className="mt-6">
            <ComingSoonPanel
              icon={Trophy}
              title="Historical trends"
              description="Weekly and monthly ambassador and community growth curves."
            />
          </TabsContent>
          <TabsContent value="exports" className="mt-6">
            <AppSection title="Export center">
              <div className="flex flex-wrap gap-2">
                <AppButton
                  variant="outline"
                  size="sm"
                  disabled={!campaignsQ.data}
                  onClick={() => exportJson("campaigns", campaignsQ.data ?? [])}
                >
                  Campaigns (JSON)
                </AppButton>
                <AppButton
                  variant="outline"
                  size="sm"
                  disabled={!communitiesQ.data}
                  onClick={() => exportJson("communities", communitiesQ.data ?? [])}
                >
                  Communities (JSON)
                </AppButton>
                <AppButton
                  variant="outline"
                  size="sm"
                  disabled={!topQ.data}
                  onClick={() => exportJson("top-referrers", topQ.data ?? [])}
                >
                  Top referrers (JSON)
                </AppButton>
              </div>
            </AppSection>
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}

function Metric({
  label,
  value,
  tone,
  isText,
}: {
  label: string;
  value: number | string;
  tone?: "warn";
  isText?: boolean;
}) {
  return (
    <AppCard>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={`mt-1 ${isText ? "text-lg font-medium" : "text-2xl font-semibold"} ${
          tone === "warn" ? "text-amber-600" : "text-foreground"
        }`}
      >
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
    </AppCard>
  );
}

function FunnelStep({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
        {label.replace(/_/g, " ")}
      </p>
      <p className="mt-1 text-lg font-semibold text-foreground">
        {value.toLocaleString()}
      </p>
    </div>
  );
}

function ComingSoonPanel({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Sparkles;
  title: string;
  description: string;
}) {
  return (
    <AppSection title={title}>
      <AppEmptyState
        icon={<Icon className="h-5 w-5" />}
        title="Instrumentation pending"
        description={description}
      />
    </AppSection>
  );
}
