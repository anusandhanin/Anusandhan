import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Timer, Sparkles, Library } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas, PrimaryButton } from "@/components/canvas";
import { supabase } from "@/integrations/supabase/client";
import { ErrorState } from "@/components/ui/state";
import { FloatingFocusButton } from "@/lib/focus-mode";
import {
  ContextualLoader,
  ContextualEmpty,
  SmartNextActions,
} from "@/components/learning";
import { FeaturePageHero, HERO_PRESETS } from "@/components/feature-board";

export const Route = createFileRoute("/_authenticated/quizzes")({
  head: () => ({ meta: [{ title: "Quizzes — Anusandhan" }] }),
  component: QuizzesPage,
});

function QuizzesPage() {
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["quizzes"],
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quizzes")
        .select("id,title,description,duration_seconds,negative_marking,marks_per_question,is_daily,created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const preset = HERO_PRESETS.quiz;
  const stats = useMemo(() => {
    const daily = data.filter((q) => q.is_daily).length;
    const avgMin = data.length
      ? Math.round(
          data.reduce((a, q) => a + (q.duration_seconds ?? 0), 0) / data.length / 60,
        )
      : 0;
    return [
      { label: "In library", value: String(data.length), caption: daily ? `${daily} daily` : "Ready to attempt" },
      { label: "Avg length", value: data.length ? `${avgMin}m` : "—", caption: "Per quiz" },
      { label: "Daily quizzes", value: String(daily), caption: daily ? "Live now" : "None today" },
    ] as const;
  }, [data]);

  return (
    <AppShell>
      <PageCanvas>
      <FloatingFocusButton module="quiz" />
      <FeaturePageHero
        feature="quiz"
        eyebrow={preset.eyebrow}
        title={preset.title}
        description={preset.description}
        primaryCta={
          <PrimaryButton to="/ai/quiz-generator">
            <Sparkles className="size-4" aria-hidden /> {preset.primaryLabel}
          </PrimaryButton>
        }
        secondaryCta={data.length ? (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 400, behavior: "smooth" })}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Library className="size-4" aria-hidden /> {preset.secondaryLabel}
          </button>
        ) : undefined}
        stats={[...stats]}
        className="mb-6"
      />

      {isLoading ? (
        <ContextualLoader preset="quiz" />
      ) : isError ? (
        <ErrorState
          title="We couldn't load your quizzes"
          description="Check your connection and try again — your attempts are safe."
          onRetry={() => refetch()}
        />
      ) : data.length === 0 ? (
        <ContextualEmpty
          icon={BookOpenCheck}
          title="No quizzes yet"
          description="Generate one from any chapter or your weakest topic — Raman builds it in seconds and grades every answer."
          primary={{ label: "Generate a quiz", href: "/ai/quiz-generator" }}
        />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            {data.map((q, i) => (
              <Link
                key={q.id}
                to="/quiz/$id"
                params={{ id: q.id }}
                style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                className="press animate-fade-up motion-reduce:animate-none p-6 bg-card border border-border rounded-3xl hover:border-brand hover:shadow-soft transition flex flex-col gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <h3 className="font-heading text-lg font-bold">{q.title}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2">{q.description}</p>
                <div className="flex items-center gap-4 text-xs text-muted-foreground mt-auto">
                  <span className="flex items-center gap-1"><Timer className="size-3" aria-hidden /> {Math.round(q.duration_seconds / 60)} min</span>
                  <span>+{q.marks_per_question} / -{q.negative_marking}</span>
                  {q.is_daily && <span className="bg-brand-soft text-brand px-2 py-0.5 rounded-full font-semibold">Daily</span>}
                </div>
              </Link>
            ))}
          </div>
          <SmartNextActions
            className="mt-8"
            heading="Based on your recent quizzes, here's where to focus next"
          />
        </>
      )}
          </PageCanvas>
    </AppShell>
  );
}
