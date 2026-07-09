import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getMyEntitlements, listAvailablePlans } from "@/lib/entitlements.functions";

export const Route = createFileRoute("/_authenticated/billing")({
  head: () => ({
    meta: [
      { title: "Billing & Plans" },
      { name: "description", content: "Your current plan, entitlements, and available upgrades." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BillingPage,
});

function BillingPage() {
  const fetchMine = useServerFn(getMyEntitlements);
  const fetchPlans = useServerFn(listAvailablePlans);
  const mine = useQuery({ queryKey: ["ent", "me"], queryFn: () => fetchMine() });
  const plans = useQuery({ queryKey: ["ent", "plans"], queryFn: () => fetchPlans() });

  return (
    <AppShell>
      <div className="container mx-auto space-y-6 py-8">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Billing & Plans</h1>
          <p className="text-sm text-muted-foreground">Your entitlements and available plans.</p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Current plan
              {mine.data && <Badge>{mine.data.planId}</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {mine.isLoading || !mine.data ? (
              <p className="text-muted-foreground">Loading…</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(mine.data.entitlements).map(([key, g]) => (
                  <div key={key} className="flex items-center justify-between rounded border p-2">
                    <span className="font-mono text-xs">{key}</span>
                    <span className="text-xs text-muted-foreground">
                      {typeof g.limit === "number"
                        ? `${g.used ?? 0} / ${g.limit}`
                        : g.enabled === false
                          ? "disabled"
                          : "enabled"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-3">
          {plans.data?.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>{p.name}</span>
                  {mine.data?.planId === p.id && <Badge variant="secondary">Current</Badge>}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                {p.entitlements.map((g) => (
                  <div key={g.key} className="flex justify-between">
                    <span className="font-mono">{g.key}</span>
                    <span>{typeof g.limit === "number" ? g.limit : g.enabled ? "yes" : "no"}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
