import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas, PageHero, Section, Chip } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/changelog")({
  head: () => ({
    meta: [
      { title: "What's new · Anusandhan" },
      { name: "description", content: "The latest updates, features, and improvements shipped to Anusandhan." },
      { property: "og:title", content: "What's new · Anusandhan" },
      { property: "og:description", content: "Release notes for Anusandhan learners and educators." },
    ],
  }),
  component: Changelog,
});

type Entry = { date: string; version: string; title: string; kind: "feature" | "improvement" | "fix"; body: string };

const ENTRIES: Entry[] = [
  { date: "2026-07-07", version: "8.0", kind: "feature", title: "Launch readiness",
    body: "Notification preferences, admin feedback inbox, and public changelog to prepare Anusandhan for beta." },
  { date: "2026-07-06", version: "7.0", kind: "feature", title: "Academic progress dashboard",
    body: "Levels, streaks, mastery, contribution heatmap, and weekly challenges — no gamification noise." },
  { date: "2026-07-05", version: "6.2", kind: "feature", title: "Career Intelligence",
    body: "Personalised exam updates: vacancies, admit cards, results, and cutoffs tied to your selected exams." },
  { date: "2026-07-04", version: "6.1", kind: "feature", title: "Content Operations Studio",
    body: "Editorial dashboard for the team to manage notes, quizzes, flashcards, and mind maps at scale." },
  { date: "2026-07-03", version: "6.0", kind: "feature", title: "Admin Studio",
    body: "Unified moderation, analytics, and content management." },
  { date: "2026-07-02", version: "5.1", kind: "feature", title: "Raman memory & Learning Journal",
    body: "Raman now remembers your journey and you can browse it as a timeline." },
];

function Changelog() {
  return (
    <AppShell>
      <PageCanvas>
        <PageHero
          eyebrow="Release notes"
          title="What's new"
          description="The latest updates shipped to Anusandhan."
        />

        <Section className="mt-8">
          <ol className="relative space-y-6 border-l border-canvas-ink/10 pl-6">
            {ENTRIES.map((e) => (
              <li key={e.version} className="relative">
                <span className="absolute -left-[27px] top-2 grid size-3 place-items-center rounded-full bg-canvas-ink/70 ring-4 ring-canvas-bg" />
                <div className="flex flex-wrap items-center gap-2 text-xs text-canvas-ink/60">
                  <Chip>{e.kind}</Chip>
                  <span className="font-mono">v{e.version}</span>
                  <span>· {new Date(e.date).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</span>
                </div>
                <h2 className="mt-2 text-lg font-semibold text-canvas-ink">{e.title}</h2>
                <p className="mt-1 text-sm text-canvas-ink/70 max-w-2xl">{e.body}</p>
              </li>
            ))}
          </ol>
        </Section>
      </PageCanvas>
    </AppShell>
  );
}
