import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Building2, MapPin, Trophy, Users } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import {
  PageCanvas,
  PageHero,
  Section,
  Surface,
  Body,
  Caption,
  Heading,
  CanvasSkeleton,
} from "@/components/canvas";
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

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Users;
}) {
  return (
    <Surface tone="tinted" className="flex items-start gap-3">
      <div className="grid h-9 w-9 place-items-center rounded-full bg-white/70 text-canvas-ink/70">
        <Icon className="h-4 w-4" aria-hidden />
      </div>
      <div className="min-w-0">
        <Caption as="div">{label}</Caption>
        <Heading className="mt-0.5 !text-[1.35rem]">{value}</Heading>
      </div>
    </Surface>
  );
}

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
        <PageCanvas>
          <CanvasSkeleton className="h-40 mt-12" />
        </PageCanvas>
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
      <PageCanvas>
        <PageHero
          eyebrow={`${c.kind.charAt(0).toUpperCase() + c.kind.slice(1)} community`}
          title={c.name}
        />
        <Section eyebrow="Snapshot">
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric label="Members" value={String(c.memberCount)} icon={Users} />
            <Metric
              label="Qualified referrals"
              value={String(c.qualifiedReferrals)}
              icon={Trophy}
            />
            <Metric label="Kind" value={c.kind} icon={Icon} />
          </div>
        </Section>
        <Section title="About this community">
          <Surface tone="tinted">
            <Body>
              Anusandhan communities are automatically derived from your profile. Update your
              institution, city and state in{" "}
              <Link to="/profile" className="text-a-blue hover:underline">
                Profile
              </Link>{" "}
              to appear here.
            </Body>
          </Surface>
        </Section>
      </PageCanvas>
    </AppShell>
  );
}

function NotFoundPage() {
  return (
    <AppShell>
      <PageCanvas>
        <PageHero
          eyebrow="Community"
          title="Community not found"
          description="This community doesn't exist yet."
        />
      </PageCanvas>
    </AppShell>
  );
}
