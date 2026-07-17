import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { MentorPremiumGate } from "@/components/raman/mentor-premium-gate";
import { MentorCoachingHeader } from "@/components/raman/coaching-header";
import { RamanSuggestedActions } from "@/components/raman/suggested-actions";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";
import { Section, Surface, Eyebrow, Heading, Body, PrimaryButton } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/raman/mentor")({
  head: () => ({ meta: [{ title: "Raman Mentor — Anusandhan" }] }),
  component: RamanMentorPage,
});

// Lazy so free users never pay the cost of loading Mentor code.
const MentorConsoleLink = lazy(async () => ({
  default: function GrantedMentorEntry() {
    return (
      <div className="space-y-8">
        <SectionErrorBoundary label="Mentor coaching header">
          <MentorCoachingHeader />
        </SectionErrorBoundary>
        <SectionErrorBoundary label="Suggested actions">
          <RamanSuggestedActions />
        </SectionErrorBoundary>
        <Section>
          <Surface tone="tinted" className="space-y-3">
            <Eyebrow>Mentor console</Eyebrow>
            <Heading>Open the full mentor workspace</Heading>
            <Body className="max-w-xl">
              Weekly review, recovery plans, exam replay, readiness scores, learning journey and Study DNA.
            </Body>
            <div className="pt-2">
              <PrimaryButton to="/mentor">
                Enter Mentor <ArrowRight className="size-4" />
              </PrimaryButton>
            </div>
          </Surface>
        </Section>
      </div>
    );
  },
}));

function RamanMentorPage() {
  return (
    <MentorPremiumGate>
      <Suspense fallback={<div className="h-40 rounded-[24px] bg-canvas-bg-alt/50 animate-pulse" />}>
        <MentorConsoleLink />
      </Suspense>
    </MentorPremiumGate>
  );
}
