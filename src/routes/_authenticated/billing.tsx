import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/site/app-shell";
import { getMyEntitlements, listAvailablePlans } from "@/lib/entitlements.functions";
import { PageCanvas, PageHero, Section, Surface, Chip, Eyebrow } from "@/components/canvas";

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
      <PageCanvas>
        <PageHero
          eyebrow="Membership"
          title="Billing & plans"
          description="Your entitlements and available plans."
          meta={mine.data ? <Chip>{mine.data.planId}</Chip> : null}
        />

        <Section className="mt-8" eyebrow="Current plan">
          <Surface tone="tinted">
            {mine.isLoading || !mine.data ? (
              <p className="text-sm text-canvas-ink/60">Loading…</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(mine.data.entitlements).map(([key, g]) => (
                  <div key={key} className="flex items-center justify-between rounded-xl bg-canvas-bg/60 px-3 py-2">
                    <span className="font-mono text-xs text-canvas-ink/80">{key}</span>
                    <span className="text-xs text-canvas-ink/60">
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
          </Surface>
        </Section>

        <Section className="mt-8" eyebrow="Available plans">
          <div className="grid gap-4 md:grid-cols-3">
            {plans.data?.map((p) => (
              <Surface key={p.id} tone="tinted" className="space-y-3">
                <div className="flex items-center justify-between">
                  <Eyebrow>{p.name}</Eyebrow>
                  {mine.data?.planId === p.id && <Chip>Current</Chip>}
                </div>
                <div className="space-y-1 text-xs text-canvas-ink/60">
                  {p.entitlements.map((g) => (
                    <div key={g.key} className="flex justify-between">
                      <span className="font-mono">{g.key}</span>
                      <span>{typeof g.limit === "number" ? g.limit : g.enabled ? "yes" : "no"}</span>
                    </div>
                  ))}
                </div>
              </Surface>
            ))}
          </div>
        </Section>
      </PageCanvas>
    </AppShell>
  );
}
