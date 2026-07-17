import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, Check } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import {
  PageCanvas,
  PageHero,
  Section,
  Surface,
  Chip,
  Caption,
  CanvasSkeletonGrid,
} from "@/components/canvas";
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
        <PageHero
          eyebrow="Community"
          title="Student Ambassadors"
          description="Grow with your peers and unlock recognition, perks and rewards."
        />
        <Section eyebrow="Levels">
          {levels.isLoading ? (
            <CanvasSkeletonGrid tiles={6} />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3" role="list">
              {(levels.data ?? []).map((lvl) => {
                const isCurrent = lvl.key === currentKey;
                const reached = currentQualified >= (lvl.min_referrals ?? 0);
                return (
                  <li key={lvl.key}>
                    <Surface
                      tone="tinted"
                      className={`h-full transition ${isCurrent ? "ring-1 ring-a-blue/60" : reached ? "" : "opacity-70"}`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="grid h-9 w-9 place-items-center rounded-full bg-a-blue/15 text-a-blue">
                          <Award className="h-4 w-4" aria-hidden />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="font-heading text-[15px] font-semibold text-canvas-ink">
                              {lvl.name}
                            </div>
                            {isCurrent ? <Chip tone="blue">Current</Chip> : null}
                          </div>
                          <Caption as="div" className="mt-0.5">
                            {lvl.min_referrals}+ qualified referrals
                          </Caption>
                          {lvl.perks?.length ? (
                            <ul className="mt-3 space-y-1.5 text-[13px] leading-[1.5] text-canvas-ink/80">
                              {lvl.perks.slice(0, 4).map((p) => (
                                <li key={p} className="flex items-start gap-1.5">
                                  <Check
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-a-emerald-ink"
                                    aria-hidden
                                  />
                                  <span>{p}</span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      </div>
                    </Surface>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </PageCanvas>
    </AppShell>
  );
}
