import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Building2, MapPin, Trophy, Users } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import {
  AppCard,
  AppMetricCard,
  AppPageHeader,
  AppSection,
  AppSkeleton,
  AppStatGrid,
} from "@/components/app/ui";
import { getCommunityBySlug } from "@/lib/community.functions";

export const Route = createFileRoute("/_authenticated/community/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.slug.replace(/-/g, " ")} — Community` },
      {
        name: "description",
        content: `Community page on Anusandhan. Members, ambassadors and growth.`,
      },
    ],
  }),
  component: CommunityDetailPage,
  notFoundComponent: NotFoundPage,
});

function CommunityDetailPage() {
  const { slug } = Route.useParams();
  const fetchCommunity = useServerFn(getCommunityBySlug);
  const q = useQuery({
    queryKey: ["community", slug],
    queryFn: () => fetchCommunity({ data: { slug } }),
  });

  if (q.isLoading) {
    return (
      <AppShell>
        <AppSkeleton className="h-40" />
      </AppShell>
    );
  }
  if (!q.data) {
    throw notFound();
  }

  const c = q.data;
  const Icon = c.kind === "city" || c.kind === "state" ? MapPin : Building2;

  return (
    <AppShell>
      <AppPageHeader
        title={c.name}
        subtitle={`${c.kind.charAt(0).toUpperCase() + c.kind.slice(1)} community`}
      />
      <AppSection>
        <AppStatGrid>
          <AppMetricCard
            label="Members"
            value={String(c.memberCount)}
            icon={<Users className="h-4 w-4" />}
          />
          <AppMetricCard
            label="Qualified referrals"
            value={String(c.qualifiedReferrals)}
            icon={<Trophy className="h-4 w-4" />}
          />
          <AppMetricCard
            label="Kind"
            value={c.kind}
            icon={<Icon className="h-4 w-4" />}
          />
        </AppStatGrid>
      </AppSection>
      <AppSection title="About this community">
        <AppCard className="p-4 text-sm text-muted-foreground">
          Anusandhan communities are automatically derived from your profile.
          Update your institution, city and state in{" "}
          <Link to="/profile" className="text-primary hover:underline">
            Profile
          </Link>{" "}
          to appear here.
        </AppCard>
      </AppSection>
    </AppShell>
  );
}

function NotFoundPage() {
  return (
    <AppShell>
      <AppPageHeader
        title="Community not found"
        subtitle="This community doesn't exist yet."
      />
    </AppShell>
  );
}
