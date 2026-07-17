import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Timer } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { supabase } from "@/integrations/supabase/client";
import { ErrorState } from "@/components/ui/state";
import { FloatingFocusButton } from "@/lib/focus-mode";
import {
  WorkspaceHero,
  ContextualLoader,
  ContextualEmpty,
  SmartNextActions,
} from "@/components/learning";

export const Route = createFileRoute("/_authenticated/quizzes")({
  head: () => ({ meta: [{ title: "Quizzes — Anusandhan" }] }),
  component: QuizzesPage,
});

function QuizzesPage() {
  const navigate = useNavigate();
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["quizzes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("quizzes").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <AppShell>
      <PageCanvas>
      <FloatingFocusButton module="quiz" />
      <WorkspaceHero
        title="Quizzes"
        context="Timed practice with adaptive difficulty."
        fallbackSurface="quiz"
        primaryLabel="Generate a quiz"
        onPrimary={() => navigate({ to: "/ai/quiz-generator" })}
        secondaryLabel={data.length ? "Browse library" : undefined}
        onSecondary={data.length ? () => window.scrollTo({ top: 400, behavior: "smooth" }) : undefined}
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
