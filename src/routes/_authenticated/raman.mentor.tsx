import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { MentorPremiumGate } from "@/components/raman/mentor-premium-gate";
import { MentorCoachingHeader } from "@/components/raman/coaching-header";
import { RamanSuggestedActions } from "@/components/raman/suggested-actions";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";

export const Route = createFileRoute("/_authenticated/raman/mentor")({
  head: () => ({ meta: [{ title: "Raman Mentor — Anusandhan" }] }),
  component: RamanMentorPage,
});

// Lazy so free users never pay the cost of loading Mentor code.
const MentorConsoleLink = lazy(async () => ({
  default: function GrantedMentorEntry() {
    return (
      <div className="space-y-4">
        <SectionErrorBoundary label="Mentor coaching header">
          <MentorCoachingHeader />
        </SectionErrorBoundary>
        <SectionErrorBoundary label="Suggested actions">
          <RamanSuggestedActions />
        </SectionErrorBoundary>
        <div className="rounded-2xl border border-border/60 bg-card p-6">
          <div className="text-[11px] font-bold uppercase tracking-widest text-primary inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5" /> Premium unlocked
          </div>
          <h2 className="mt-2 font-heading text-2xl font-semibold">
            Open the full Mentor console
          </h2>
          <p className="mt-1 text-sm text-muted-foreground max-w-xl">
            Weekly review, recovery plans, exam replay, readiness scores, learning journey and Study DNA.
          </p>
          <Link
            to="/mentor"
            className="mt-4 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-foreground text-background text-sm font-semibold hover:opacity-90"
          >
            Enter Mentor <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    );
  },
}));

function RamanMentorPage() {
  return (
    <MentorPremiumGate>
      <Suspense fallback={<div className="h-40 rounded-2xl bg-muted/40 animate-pulse" />}>
        <MentorConsoleLink />
      </Suspense>
    </MentorPremiumGate>
  );
}
