import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Timer } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/quizzes")({
  head: () => ({ meta: [{ title: "Quizzes — Anusandhan" }] }),
  component: QuizzesPage,
});

function QuizzesPage() {
  const { data = [] } = useQuery({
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

      {data.length === 0 ? (
        <div className="bg-card border border-border rounded-3xl p-12 text-center">
          <BookOpenCheck className="size-10 text-muted-foreground mx-auto mb-3" />
          <h2 className="font-heading text-xl font-bold mb-1">No quizzes yet</h2>
          <p className="text-muted-foreground text-sm">An admin can add quizzes and questions from the admin panel.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {data.map((q) => (
            <Link
              key={q.id}
              to="/quiz/$id"
              params={{ id: q.id }}
              className="p-6 bg-card border border-border rounded-3xl hover:border-brand hover:shadow-soft transition flex flex-col gap-3"
            >
              <h3 className="font-heading text-lg font-bold">{q.title}</h3>
              <p className="text-sm text-muted-foreground line-clamp-2">{q.description}</p>
              <div className="flex items-center gap-4 text-xs text-muted-foreground mt-auto">
                <span className="flex items-center gap-1"><Timer className="size-3" /> {Math.round(q.duration_seconds / 60)} min</span>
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
