// Phase 6.2 — Career Intelligence student dashboard (/career)

import { useState } from "react";
import {
  createFileRoute,
  Link,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bell,
  Calendar,
  ExternalLink,
  Sparkles,
  Users,
  AlertCircle,
  Clock,
  Filter,
  BookOpen,
  Star,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/ui/state";
import {
  getCareerFeed,
  getUpcomingDeadlines,
  NOTIFICATION_CATEGORIES,
  type ExamNotification,
} from "@/lib/career-intelligence.functions";

const CATEGORY_LABELS: Record<string, string> = {
  notification: "Notification",
  vacancy: "Vacancy",
  application_open: "Applications Open",
  last_date: "Last Date",
  correction: "Correction Window",
  admit_card: "Admit Card",
  exam_date: "Exam Date",
  answer_key: "Answer Key",
  result: "Result",
  cutoff: "Cut-off",
  counselling: "Counselling",
  interview: "Interview",
  document_verification: "Document Verification",
  syllabus_update: "Syllabus Update",
  eligibility_change: "Eligibility",
};

const URGENT_CATEGORIES = new Set([
  "last_date",
  "admit_card",
  "exam_date",
  "result",
]);

export const Route = createFileRoute("/_authenticated/career")({
  head: () => ({
    meta: [
      { title: "Career Intelligence — Anusandhan" },
      {
        name: "description",
        content:
          "Notifications, vacancies, admit cards, results, and counselling — everything about your selected exams in one place.",
      },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8">
          <Card className="p-6">
            <h2 className="text-lg font-semibold">
              Couldn't load Career Intelligence
            </h2>
            <p className="text-sm text-muted-foreground mt-2">
              {error.message}
            </p>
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
  component: CareerPage,
});

function CareerPage() {
  const feedFn = useServerFn(getCareerFeed);
  const deadlinesFn = useServerFn(getUpcomingDeadlines);
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [selected, setSelected] = useState<ExamNotification | null>(null);

  const { data: feed, isLoading } = useQuery({
    queryKey: ["career-feed", category],
    queryFn: () => feedFn({ data: { category, limit: 50 } }),
  });

  const { data: deadlines = [] } = useQuery({
    queryKey: ["career-deadlines"],
    queryFn: () => deadlinesFn(),
  });

  const items = feed?.items ?? [];
  const hasSelections = (feed?.selected_exam_ids?.length ?? 0) > 0;
  const featured = items.filter((n) => n.featured);
  const regular = items.filter((n) => !n.featured);

  return (
    <AppShell>
      <PageCanvas>
      <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Bell className="size-3.5" /> Career Intelligence
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold mt-1">
              Your Exam Companion
            </h1>
            <p className="text-muted-foreground max-w-2xl mt-1">
              Notifications, dates, and updates for your selected exams — never
              miss a deadline again.
            </p>
          </div>
          {!hasSelections && (
            <Link to="/onboarding">
              <Button variant="outline" size="sm">
                Select Exams
              </Button>
            </Link>
          )}
        </header>

        {/* Deadlines strip */}
        {deadlines.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Clock className="size-3.5" /> Upcoming Deadlines
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {deadlines.slice(0, 4).map((d) => {
                const days = Math.max(
                  0,
                  Math.ceil(
                    (new Date(d.event_date).getTime() - Date.now()) /
                      (24 * 60 * 60 * 1000),
                  ),
                );
                const urgent = days <= 7;
                return (
                  <Card
                    key={d.id}
                    className={`p-4 ${urgent ? "border-amber-500/40" : ""}`}
                  >
                    <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                      <Badge variant="outline" className="text-[10px]">
                        {CATEGORY_LABELS[d.category] ?? d.category}
                      </Badge>
                    </div>
                    <div className="text-sm font-medium mt-2 line-clamp-2">
                      {d.title}
                    </div>
                    <div
                      className={`mt-2 font-heading text-xl font-bold ${
                        urgent ? "text-amber-500" : ""
                      }`}
                    >
                      {days === 0 ? "Today" : `${days}d left`}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {new Date(d.event_date).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                      {d.exam_name ? ` · ${d.exam_name}` : ""}
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* Category filter */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Filter className="size-3.5" /> Filter
          </div>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              label="All"
              active={!category}
              onClick={() => setCategory(undefined)}
            />
            {NOTIFICATION_CATEGORIES.map((c) => (
              <FilterChip
                key={c}
                label={CATEGORY_LABELS[c] ?? c}
                active={category === c}
                onClick={() => setCategory(c)}
              />
            ))}
          </div>
        </section>

        {/* Feed */}
        {isLoading ? (
          <LoadingState label="Loading your feed…" />
        ) : items.length === 0 ? (
          <Card className="p-8 text-center">
            <AlertCircle className="size-6 mx-auto text-muted-foreground" />
            <div className="font-semibold mt-2">No updates yet</div>
            <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
              {hasSelections
                ? "New notifications for your selected exams will appear here."
                : "Select your target exams to receive personalized notifications."}
            </p>
          </Card>
        ) : (
          <div className="space-y-6">
            {featured.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Star className="size-3.5" /> Featured
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {featured.map((n) => (
                    <NotificationCard
                      key={n.id}
                      n={n}
                      onOpen={() => setSelected(n)}
                    />
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Bell className="size-3.5" /> Latest
              </div>
              <div className="space-y-3">
                {regular.map((n) => (
                  <NotificationCard
                    key={n.id}
                    n={n}
                    onOpen={() => setSelected(n)}
                  />
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {selected && (
        <NotificationDrawer
          n={selected}
          onClose={() => setSelected(null)}
        />
      )}
          </PageCanvas>
    </AppShell>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-2.5 py-1 text-[11px] border transition ${
        active
          ? "bg-brand text-brand-foreground border-brand"
          : "border-border text-muted-foreground hover:border-brand/50"
      }`}
    >
      {label}
    </button>
  );
}

function NotificationCard({
  n,
  onOpen,
}: {
  n: ExamNotification;
  onOpen: () => void;
}) {
  const urgent = URGENT_CATEGORIES.has(n.category);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-left"
    >
      <Card
        className={`p-5 hover:border-brand transition-colors ${
          urgent ? "border-amber-500/40" : ""
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {CATEGORY_LABELS[n.category] ?? n.category}
              </Badge>
              {n.exam_name && (
                <Badge variant="secondary" className="text-[10px]">
                  {n.exam_name}
                </Badge>
              )}
              {n.featured && (
                <Badge className="text-[10px] bg-brand text-brand-foreground">
                  Featured
                </Badge>
              )}
            </div>
            <h3 className="font-heading text-lg font-bold mt-2">{n.title}</h3>
            {(n.ai_summary || n.summary) && (
              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                {n.ai_summary ?? n.summary}
              </p>
            )}
            <div className="flex flex-wrap gap-3 mt-3 text-[11px] text-muted-foreground">
              {n.vacancies_total != null && (
                <span className="flex items-center gap-1">
                  <Users className="size-3" />
                  {n.vacancies_total.toLocaleString()} vacancies
                </span>
              )}
              {n.event_date && (
                <span className="flex items-center gap-1">
                  <Calendar className="size-3" />
                  {new Date(n.event_date).toLocaleDateString()}
                </span>
              )}
              {n.published_at && (
                <span>
                  Published{" "}
                  {new Date(n.published_at).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        </div>
      </Card>
    </button>
  );
}

function NotificationDrawer({
  n,
  onClose,
}: {
  n: ExamNotification;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full bg-background border-l shadow-2xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b sticky top-0 bg-background z-10">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline" className="text-[10px]">
              {CATEGORY_LABELS[n.category] ?? n.category}
            </Badge>
            {n.exam_name && (
              <Badge variant="secondary" className="text-[10px]">
                {n.exam_name}
              </Badge>
            )}
          </div>
          <h2 className="font-heading text-xl font-bold mt-2">{n.title}</h2>
          <div className="flex items-center gap-2 mt-3">
            {n.official_url && (
              <a
                href={n.official_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button size="sm">
                  <ExternalLink className="size-3.5 mr-1.5" />
                  Official Notice
                </Button>
              </a>
            )}
            <Button size="sm" variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>

        <div className="p-5 space-y-5 text-sm">
          {n.ai_summary && (
            <div>
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                <Sparkles className="size-3" /> Summary
              </div>
              <p>{n.ai_summary}</p>
            </div>
          )}
          {n.summary && (
            <div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                Summary
              </div>
              <p>{n.summary}</p>
            </div>
          )}
          {n.body && (
            <div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                Details
              </div>
              <p className="whitespace-pre-wrap">{n.body}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {n.vacancies_total != null && (
              <MetaRow
                label="Vacancies"
                value={n.vacancies_total.toLocaleString()}
              />
            )}
            {n.event_date && (
              <MetaRow
                label="Event Date"
                value={new Date(n.event_date).toLocaleDateString()}
              />
            )}
          </div>
          {n.eligibility && (
            <MetaRow label="Eligibility" value={n.eligibility} />
          )}

          {n.important_dates.length > 0 && (
            <div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
                Important Dates
              </div>
              <div className="space-y-2">
                {n.important_dates.map((d, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-sm p-2 rounded-md bg-muted/50"
                  >
                    <span>{d.label}</span>
                    <span className="text-muted-foreground">
                      {new Date(d.date).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommended actions */}
          <div className="pt-4 border-t">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
              Recommended Actions
            </div>
            <div className="grid grid-cols-2 gap-2">
              <ActionLink to="/planner" label="Update Plan" icon={<Calendar className="size-3.5" />} />
              <ActionLink to="/ai/mock-tests" label="Take Mock" icon={<BookOpen className="size-3.5" />} />
              <ActionLink to="/ai/revision-studio" label="Revise" icon={<Sparkles className="size-3.5" />} />
              <ActionLink to="/ai/nova" label="Ask Raman" icon={<Sparkles className="size-3.5" />} />
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 text-sm">{value}</div>
    </div>
  );
}

function ActionLink({
  to,
  label,
  icon,
}: {
  to: string;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-md border hover:border-brand hover:text-brand transition"
    >
      {icon}
      {label}
    </Link>
  );
}
