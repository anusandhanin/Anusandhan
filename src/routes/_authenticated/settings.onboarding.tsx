/**
 * Settings — Onboarding & Getting Started.
 *
 * Lets a student revisit their onboarding answers and reopen the product
 * tour / first-run panel. Pure UI over existing infrastructure.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { RefreshCw, PlayCircle, ArrowRight } from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { PageCanvas, PageHero, Section, Surface, PrimaryButton } from "@/components/canvas";
import { openProductTour, reopenFirstRunPanel } from "@/components/first-run";
import { useFirstRunState, BEGINNER_MILESTONES } from "@/lib/first-run";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings/onboarding")({
  head: () => ({
    meta: [
      { title: "Getting Started · Anusandhan" },
      { name: "description", content: "Revisit your onboarding, reopen the tour and see your beginner milestones." },
    ],
  }),
  component: SettingsOnboarding,
});

function SettingsOnboarding() {
  const state = useFirstRunState();
  const unlocked = Object.values(state.milestonesUnlocked).filter(Boolean).length;

  return (
    <AppShell>
      <PageCanvas>
        <PageHero
          eyebrow="Settings"
          title="Getting started"
          description="Revisit your onboarding, reopen the guided tour, or show the first-week panel again."
        />

        <Section>
          <div className="grid gap-3 sm:grid-cols-2">
            <Surface className="p-5">
              <h3 className="text-sm font-heading font-bold">Update your preferences</h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Change your exam, level, goal or daily study time. Everything personalises around your answers.
              </p>
              <div className="mt-3">
                <Link
                  to="/onboarding"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand"
                >
                  Retake onboarding <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </Surface>

            <Surface className="p-5">
              <h3 className="text-sm font-heading font-bold">Guided tour</h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Replay the short product tour of Classroom, Notes, Notebook, Raman and Exam Hub.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <PrimaryButton
                  onClick={() => {
                    openProductTour();
                    toast.success("Tour restarted");
                  }}
                >
                  <PlayCircle className="size-4" aria-hidden /> Replay tour
                </PrimaryButton>
                <button
                  type="button"
                  onClick={() => {
                    reopenFirstRunPanel();
                    toast.success("First-week panel re-enabled");
                  }}
                  className="inline-flex items-center gap-1.5 h-11 min-w-11 px-4 rounded-full border border-border bg-card text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <RefreshCw className="size-4" aria-hidden /> Show getting-started panel
                </button>
              </div>
            </Surface>
          </div>
        </Section>

        <Section title="Beginner milestones" description={`${unlocked} of ${BEGINNER_MILESTONES.length} unlocked`}>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {BEGINNER_MILESTONES.map((m) => {
              const done = state.milestonesUnlocked[m.key];
              return (
                <li
                  key={m.key}
                  className={`rounded-xl border p-3 flex flex-col gap-1 ${
                    done ? "border-emerald-500/30 bg-emerald-500/5" : "border-border bg-muted/30"
                  }`}
                >
                  <span aria-hidden className="text-lg">{m.emoji}</span>
                  <span className="text-xs font-heading font-bold leading-tight">{m.title}</span>
                  <span className="text-[10px] text-muted-foreground leading-snug">{m.description}</span>
                </li>
              );
            })}
          </ul>
        </Section>
      </PageCanvas>
    </AppShell>
  );
}
