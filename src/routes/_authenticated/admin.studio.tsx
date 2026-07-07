import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Sparkles,
  ShieldCheck,
  MessageSquare,
  Activity,
  GraduationCap,
  FolderTree,
  FileText,
  ListChecks,
  Layers,
  ArrowRight,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/ui/state";
import { supabase } from "@/integrations/supabase/client";
import {
  getAdminOverview,
  listRecentFeedback,
  type AdminOverview,
} from "@/lib/admin-studio.functions";

export const Route = createFileRoute("/_authenticated/admin.studio")({
  head: () => ({
    meta: [
      { title: "Admin Studio — Anusandhan" },
      { name: "description", content: "Platform operating system — content, users, analytics, and health." },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const userId = (context as { user?: { id: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8">
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Couldn't load Admin Studio</h2>
            <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
            <Button
              className="mt-4"
              onClick={() => {
                reset();
                router.invalidate();
              }}
            >
              Try again
            </Button>
          </Card>
        </div>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell>
      <div className="p-8">Not found.</div>
    </AppShell>
  ),
  component: AdminStudioPage,
});

function AdminStudioPage() {
  const overviewFn = useServerFn(getAdminOverview);
  const feedbackFn = useServerFn(listRecentFeedback);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-studio-overview"],
    queryFn: () => overviewFn(),
  });
  const { data: feedback = [] } = useQuery({
    queryKey: ["admin-studio-feedback"],
    queryFn: () => feedbackFn(),
  });

  return (
    <AppShell>
      <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <ShieldCheck className="size-3.5" /> Admin Studio
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold mt-1">Platform Operations</h1>
            <p className="text-muted-foreground max-w-2xl mt-1">
              The internal operating system for managing Anusandhan — content, users, analytics, and health.
            </p>
          </div>
          <Link to="/admin">
            <Button variant="outline" size="sm">
              Legacy CRUD panel
            </Button>
          </Link>
        </header>

        {isLoading || !data ? (
          <LoadingState label="Loading platform metrics…" />
        ) : (
          <>
            <Section icon={<LayoutDashboard className="size-3.5" />} title="Platform Overview">
              <StatGrid
                stats={[
                  { label: "Total Users", value: data.platform.total_users },
                  { label: "Active Today", value: data.platform.active_today, tone: "brand" },
                  { label: "New this Week", value: data.platform.new_this_week },
                  { label: "Paid Users", value: data.platform.paid_users },
                ]}
              />
            </Section>

            <Section icon={<BookOpen className="size-3.5" />} title="Learning Overview">
              <StatGrid
                stats={[
                  { label: "Notes", value: data.learning.notes },
                  { label: "Flashcards", value: data.learning.flashcards },
                  { label: "Quizzes", value: data.learning.quizzes },
                  { label: "PYQ Sessions", value: data.learning.pyq_sessions },
                  { label: "Mock Attempts", value: data.learning.mock_sessions },
                  { label: "Raman Messages", value: data.learning.raman_messages },
                  { label: "Missions Done", value: data.learning.missions_completed },
                ]}
              />
            </Section>

            <Section icon={<FolderTree className="size-3.5" />} title="Content Overview">
              <StatGrid
                stats={[
                  { label: "Exams", value: data.content.exams },
                  { label: "Subjects", value: data.content.subjects },
                  { label: "Chapters", value: data.content.chapters },
                  { label: "Concepts", value: data.content.concepts },
                  { label: "Learning Assets", value: data.content.learning_assets },
                  {
                    label: "Pending Reviews",
                    value: data.content.pending_reviews,
                    tone: data.content.pending_reviews > 0 ? "warning" : undefined,
                  },
                ]}
              />
            </Section>

            <Section icon={<Activity className="size-3.5" />} title="System Health (7d)">
              <StatGrid
                stats={[
                  { label: "AI Requests", value: data.health.ai_requests_7d },
                  {
                    label: "Failed Requests",
                    value: data.health.ai_failures_7d,
                    tone: data.health.ai_failures_7d > 0 ? "warning" : undefined,
                  },
                  {
                    label: "Error Rate",
                    value: `${data.health.error_rate}%`,
                    tone: data.health.error_rate > 5 ? "danger" : undefined,
                  },
                ]}
              />
            </Section>
          </>
        )}

        {/* Management sections — link into existing admin surfaces / future studios */}
        <Section icon={<Sparkles className="size-3.5" />} title="Management">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <ManageCard
              icon={<GraduationCap className="size-4" />}
              title="Exam Management"
              desc="Exams, categories, patterns, calendar."
              to="/admin"
            />
            <ManageCard
              icon={<FolderTree className="size-4" />}
              title="Syllabus Manager"
              desc="Subject → Chapter → Topic tree."
              to="/admin"
            />
            <ManageCard
              icon={<FileText className="size-4" />}
              title="PYQ Manager"
              desc="Papers, questions, solutions, tags."
              to="/admin"
            />
            <ManageCard
              icon={<Layers className="size-4" />}
              title="Learning Assets"
              desc="Notes, flashcards, mind maps, mocks."
              to="/library"
            />
            <ManageCard
              icon={<ListChecks className="size-4" />}
              title="AI Review Queue"
              desc="Approve, reject, archive AI content."
              to="/admin"
            />
            <ManageCard
              icon={<Users className="size-4" />}
              title="User Management"
              desc="Roles, activity, suspend, restore."
              to="/admin"
            />
            <ManageCard
              icon={<Activity className="size-4" />}
              title="AI Health"
              desc="Provider status, retry, cost."
              to="/admin/ai-health"
            />
            <ManageCard
              icon={<MessageSquare className="size-4" />}
              title="Feedback Center"
              desc="Reports, bugs, suggestions."
              to="/admin"
            />
          </div>
        </Section>

        {/* Feedback preview */}
        <Section icon={<MessageSquare className="size-3.5" />} title="Recent Feedback">
          {feedback.length === 0 ? (
            <Card className="p-6 text-sm text-muted-foreground">No feedback tickets yet.</Card>
          ) : (
            <Card className="divide-y">
              {feedback.map((t) => (
                <div key={t.id} className="p-4 flex items-start gap-3">
                  <Badge variant="outline" className="text-[10px] capitalize shrink-0">
                    {t.kind}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">{t.message}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {new Date(t.created_at).toLocaleString()}
                    </div>
                  </div>
                  <Badge variant="secondary" className="text-[10px] capitalize">
                    {t.status ?? "open"}
                  </Badge>
                </div>
              ))}
            </Card>
          )}
        </Section>
      </div>
    </AppShell>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {icon} {title}
      </div>
      {children}
    </section>
  );
}

type Stat = { label: string; value: number | string; tone?: "brand" | "warning" | "danger" };

function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {stats.map((s) => (
        <Card key={s.label} className="p-4">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{s.label}</div>
          <div
            className={`font-heading text-3xl font-bold mt-1 ${
              s.tone === "brand"
                ? "text-brand"
                : s.tone === "warning"
                  ? "text-amber-500"
                  : s.tone === "danger"
                    ? "text-destructive"
                    : ""
            }`}
          >
            {typeof s.value === "number" ? s.value.toLocaleString() : s.value}
          </div>
        </Card>
      ))}
    </div>
  );
}

function ManageCard({
  icon,
  title,
  desc,
  to,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  to: string;
}) {
  return (
    <Link to={to} className="block">
      <Card className="p-4 h-full hover:border-brand transition-colors group">
        <div className="flex items-start justify-between gap-2">
          <div className="rounded-md p-2 bg-muted text-muted-foreground group-hover:text-brand group-hover:bg-brand/10 transition">
            {icon}
          </div>
          <ArrowRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition" />
        </div>
        <div className="mt-3 font-semibold text-sm">{title}</div>
        <div className="text-xs text-muted-foreground mt-1">{desc}</div>
      </Card>
    </Link>
  );
}
