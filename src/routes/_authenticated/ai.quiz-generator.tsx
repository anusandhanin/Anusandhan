import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Wand2, Sparkles, Loader2, CheckCircle2, Clock } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/ai/quiz-generator")({
  head: () => ({ meta: [{ title: "AI Quiz Generator — Anusandhan" }] }),
  component: QuizGenerator,
});

function QuizGenerator() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(10);

  // Phase 4.3 — consume PDF selection handoff.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { consumeSeed, seedTopic } = await import("@/lib/pdf-handoff");
      const seed = consumeSeed("quiz");
      if (!seed || cancelled) return;
      setTopic(seedTopic(seed));
      toast.success(`Seeded from "${seed.docTitle}" — click Generate Quiz.`);
    })();
    return () => { cancelled = true; };
  }, []);


  const { data: history = [] } = useQuery({
    queryKey: ["ai-quiz-gens", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_quiz_generations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });

  const generate = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("ai_quiz_generations").insert({
        user_id: user!.id,
        topic,
        difficulty,
        question_count: count,
        status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTopic("");
      qc.invalidateQueries({ queryKey: ["ai-quiz-gens"] });
    },
  });

  return (
    <AppShell>
      <header className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="size-12 rounded-2xl bg-brand-soft text-brand grid place-items-center">
            <Wand2 className="size-6" />
          </div>
          <div>
            <h1 className="font-heading text-3xl font-bold">AI Quiz Generator</h1>
            <p className="text-muted-foreground text-sm">Describe a topic. Get an instant practice quiz.</p>
          </div>
        </div>
      </header>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-3xl p-6">
          <h2 className="font-heading font-bold mb-4 flex items-center gap-2">
            <Sparkles className="size-4 text-brand" /> Create a quiz
          </h2>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Topic</label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Photosynthesis, Newton's Laws, French verbs…"
                className="mt-1 w-full px-4 py-3 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="mt-1 w-full px-4 py-3 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                  <option value="expert">Expert</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Questions</label>
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="mt-1 w-full px-4 py-3 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand"
                />
              </div>
            </div>
            <button
              onClick={() => generate.mutate()}
              disabled={!topic.trim() || generate.isPending}
              className="w-full py-3 bg-brand text-brand-foreground rounded-xl font-bold hover:opacity-90 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {generate.isPending ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
              Generate Quiz
            </button>
            <p className="text-xs text-muted-foreground text-center">
              ✨ AI generation will activate once connected. Your requests are queued and saved.
            </p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-3xl p-6">
          <h2 className="font-heading font-bold mb-4">Recent generations</h2>
          <div className="space-y-3">
            {history.map((h) => (
              <div key={h.id} className="p-4 bg-surface border border-border rounded-xl">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{h.topic}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {h.question_count} questions • {h.difficulty}
                    </div>
                  </div>
                  <StatusPill status={h.status} />
                </div>
              </div>
            ))}
            {!history.length && (
              <div className="text-center text-sm text-muted-foreground py-8">No generations yet.</div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon: any }> = {
    pending: { label: "Queued", cls: "bg-warning/15 text-warning", icon: Clock },
    ready: { label: "Ready", cls: "bg-success/15 text-success", icon: CheckCircle2 },
    failed: { label: "Failed", cls: "bg-destructive/15 text-destructive", icon: Clock },
  };
  const s = map[status] || map.pending;
  const Icon = s.icon;
  return (
    <span className={`text-[10px] px-2 py-1 rounded-full font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 ${s.cls}`}>
      <Icon className="size-3" /> {s.label}
    </span>
  );
}
