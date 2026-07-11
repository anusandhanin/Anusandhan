import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/site/app-shell";
import { getStudyFeature, StudyFeatureWorkspace } from "@/components/classroom/study-feature-workspace";

export const Route = createFileRoute("/_authenticated/classroom/features/$feature")({
  head: ({ params }) => {
    const feature = getStudyFeature(params.feature);
    return {
      meta: [
        { title: `${feature?.shortLabel ?? "Study Feature"} Workspace — Anusandhan` },
        { name: "description", content: feature?.hero ?? "A premium study feature workspace connected to Classroom intelligence." },
      ],
    };
  },
  component: ClassroomStudyFeaturePage,
});

function ClassroomStudyFeaturePage() {
  const { feature: slug } = Route.useParams();
  const feature = getStudyFeature(slug);

  if (!feature) {
    return (
      <AppShell>
        <main className="mx-auto max-w-2xl px-4 py-10">
          <section className="rounded-3xl border border-border bg-card p-6">
            <h1 className="font-heading text-2xl font-black">Study feature not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">Choose a workspace from the Classroom Study Features grid.</p>
            <Link
              to="/classroom"
              className="mt-5 inline-flex h-10 items-center rounded-full bg-brand px-4 text-sm font-bold text-brand-foreground"
            >
              Back to Classroom
            </Link>
          </section>
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <StudyFeatureWorkspace feature={feature} />
    </AppShell>
  );
}