import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, Check } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import {
  AppCard,
  AppPageHeader,
  AppSection,
  AppSkeleton,
} from "@/components/app/ui";
import { getAmbassadorLevels, getReferralDashboard } from "@/lib/referrals.functions";

export const Route = createFileRoute("/_authenticated/community/ambassadors")({
  head: () => ({
    meta: [
      { title: "Ambassadors — Community" },
      {
        name: "description",
        content: "Ambassador levels, perks and progression on Anusandhan.",
      },
    ],
  }),
  component: AmbassadorsPage,
});

function AmbassadorsPage() {
  const fetchLevels = useServerFn(getAmbassadorLevels);
  const fetchDash = useServerFn(getReferralDashboard);
  const levels = useQuery({ queryKey: ["ambassador-levels"], queryFn: () => fetchLevels() });
  const dash = useQuery({
    queryKey: ["referrals", "dashboard"],
    queryFn: () => fetchDash({ data: {} }),
  });
  const currentKey = dash.data?.level?.key ?? "explorer";
  const currentQualified = dash.data?.progress?.qualified ?? 0;

  return (
    <AppShell>
      <PageCanvas>
      <AppPageHeader
        title="Student Ambassadors"
        subtitle="Grow with your peers and unlock recognition, perks and rewards."
      />
      <AppSection>
        {levels.isLoading ? (
          <AppSkeleton className="h-64" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(levels.data ?? []).map((lvl) => {
              const isCurrent = lvl.key === currentKey;
              const reached = currentQualified >= (lvl.min_referrals ?? 0);
              return (
                <AppCard
                  key={lvl.key}
                  className={
                    "p-4 " + (isCurrent ? "border-primary" : reached ? "" : "opacity-70")
                  }
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-md bg-primary/10 p-2 text-primary">
                      <Award className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="text-sm font-semibold">{lvl.name}</div>
                        {isCurrent ? (
                          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                            Current
                          </span>
                        ) : null}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {lvl.min_referrals}+ qualified referrals
                      </div>
                      {lvl.perks?.length ? (
                        <ul className="mt-3 space-y-1 text-xs">
                          {lvl.perks.slice(0, 4).map((p) => (
                            <li key={p} className="flex items-start gap-1.5">
                              <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                              <span>{p}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </AppCard>
              );
            })}
          </div>
        )}
      </AppSection>
          </PageCanvas>
    </AppShell>
  );
}
