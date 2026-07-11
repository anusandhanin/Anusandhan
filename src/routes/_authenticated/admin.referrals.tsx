import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Check, ShieldAlert, Users, X } from "lucide-react";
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
import {
  adminListFraudQueue,
  adminOverview,
  adminResolveFraud,
  adminTopReferrers,
} from "@/lib/referrals.functions";

export const Route = createFileRoute("/_authenticated/admin/referrals")({
  head: () => ({ meta: [{ title: "Referrals — Admin" }] }),
  component: AdminReferralsPage,
});

function AdminReferralsPage() {
  const qc = useQueryClient();
  const fetchOverview = useServerFn(adminOverview);
  const fetchQueue = useServerFn(adminListFraudQueue);
  const fetchTop = useServerFn(adminTopReferrers);
  const resolve = useServerFn(adminResolveFraud);

  const overviewQ = useQuery({ queryKey: ["admin", "referrals", "overview"], queryFn: () => fetchOverview() });
  const queueQ = useQuery({ queryKey: ["admin", "referrals", "queue"], queryFn: () => fetchQueue({ data: { limit: 50 } }) });
  const topQ = useQuery({ queryKey: ["admin", "referrals", "top"], queryFn: () => fetchTop({ data: { limit: 20 } }) });

  const resolveM = useMutation({
    mutationFn: (v: { id: string; approve: boolean }) => resolve({ data: v }),
    onSuccess: (_r, v) => {
      toast.success(v.approve ? "Approved" : "Rejected");
      qc.invalidateQueries({ queryKey: ["admin", "referrals"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8 md:py-10">
        <AppPageHeader
          title="Referral operations"
          subtitle="Overview, top referrers, and the fraud review queue."
        />

        <AppSection title="Overview" className="mt-6">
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
                  <FunnelStep key={k} label={k} value={v} />
                ))}
              </div>
            </>
          )}
        </AppSection>

        <AppSection title="Fraud queue" className="mt-8">
          {queueQ.isLoading ? (
            <AppSkeleton className="h-32" />
          ) : (queueQ.data ?? []).length === 0 ? (
            <AppEmptyState title="Queue clear" description="No pending fraud cases." icon={<ShieldAlert className="h-5 w-5" />} />
          ) : (
            <div className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card">
              {(queueQ.data ?? []).map((row: any) => (
                <div key={row.id} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                  <div>
                    <p className="flex items-center gap-2 font-medium text-foreground">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      Score {Number(row.score).toFixed(2)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {(row.reasons ?? []).join(" · ") || "no specific reasons"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Ref {String(row.referral_id).slice(0, 8)}… • {new Date(row.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <AppButton
                      size="sm"
                      variant="outline"
                      disabled={resolveM.isPending}
                      onClick={() => resolveM.mutate({ id: row.id, approve: true })}
                    >
                      <Check className="mr-1 h-4 w-4" /> Approve
                    </AppButton>
                    <AppButton
                      size="sm"
                      variant="outline"
                      disabled={resolveM.isPending}
                      onClick={() => resolveM.mutate({ id: row.id, approve: false })}
                    >
                      <X className="mr-1 h-4 w-4" /> Reject
                    </AppButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </AppSection>

        <AppSection title="Top referrers" className="mt-8">
          {topQ.isLoading ? (
            <AppSkeleton className="h-32" />
          ) : (topQ.data ?? []).length === 0 ? (
            <AppEmptyState title="No data yet" description="Once learners refer friends they'll show up here." icon={<Users className="h-5 w-5" />} />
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
                  {(topQ.data ?? []).map((row: any) => (
                    <tr key={row.user_id} className="border-t border-border/60">
                      <td className="px-4 py-2 font-mono text-xs text-foreground">{String(row.user_id).slice(0, 8)}…</td>
                      <td className="px-4 py-2 text-muted-foreground">{row.current_level}</td>
                      <td className="px-4 py-2 text-right text-foreground">{row.qualified}</td>
                      <td className="px-4 py-2 text-right text-muted-foreground">{row.rewarded}</td>
                      <td className="px-4 py-2 text-right text-muted-foreground">{row.premium_days_earned}</td>
                      <td className="px-4 py-2 text-right text-muted-foreground">{row.ai_credits_earned}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AppSection>
      </div>
    </AppShell>
  );
}

function Metric({ label, value, tone, isText }: { label: string; value: number | string; tone?: "warn"; isText?: boolean }) {
  return (
    <AppCard>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 ${isText ? "text-lg font-medium" : "text-2xl font-semibold"} ${tone === "warn" ? "text-amber-600" : "text-foreground"}`}>
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
    </AppCard>
  );
}

function FunnelStep({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label.replace(/_/g, " ")}</p>
      <p className="mt-1 text-lg font-semibold text-foreground">{value.toLocaleString()}</p>
    </div>
  );
}
