import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Timer, Sparkles } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, ErrorState, SkeletonGrid } from "@/components/ui/state";

export const Route = createFileRoute("/_authenticated/quizzes")({
  head: () => ({ meta: [{ title: "Quizzes — Anusandhan" }] }),
  component: QuizzesPage,
});

function QuizzesPage() {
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
      <h1 className="font-heading text-3xl font-bold mb-2">Quizzes</h1>
      <p className="text-muted-foreground mb-6">Sharpen your skills with timed practice sessions.</p>

      {isLoading ? (
        <SkeletonGrid count={4} className="sm:grid-cols-2 lg:grid-cols-2" />
      ) : isError ? (
        <ErrorState
          title="We couldn't load your quizzes"
          description="Check your connection and try again — your attempts are safe."
          onRetry={() => refetch()}
        />
      ) : data.length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="No quizzes here yet"
          description="Generate your first AI quiz from any chapter or your weakest topic — Raman builds it in seconds and grades every answer."
          action={
            <Link
              to="/ai/quiz-generator"
              className="press inline-flex items-center gap-1.5 h-11 px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Sparkles className="size-4" aria-hidden /> Generate a quiz
            </Link>
          }
        />
      ) : (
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
      )}
    </AppShell>
  );
}
