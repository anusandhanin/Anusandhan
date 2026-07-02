import { createFileRoute, useParams, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Timer, Bookmark, Check, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { RewardModal, type RewardSummary } from "@/components/gamification/reward-modal";
import { recordLearningEvent, bumpChallengeProgress, syncMissionProgress } from "@/lib/learning-engine";


export const Route = createFileRoute("/_authenticated/quiz/$id")({
  head: () => ({ meta: [{ title: "Quiz — Anusandhan" }] }),
  component: QuizRunner,
});

function QuizRunner() {
  const { id } = useParams({ from: "/_authenticated/quiz/$id" });
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: quiz } = useQuery({
    queryKey: ["quiz", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("quizzes").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: questions = [] } = useQuery({
    queryKey: ["questions", id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_quiz_questions", { _quiz_id: id });
      if (error) throw error;
      return (data ?? []) as { id: string; quiz_id: string; question: string; options: string[]; explanation: string | null; sort_order: number; correct_index?: number }[];
    },
  });

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [remaining, setRemaining] = useState<number>(0);
  const [reward, setReward] = useState<RewardSummary | null>(null);
  const [rewardOpen, setRewardOpen] = useState(false);
  const [correctMap, setCorrectMap] = useState<Record<string, number>>({});
  const [serverResult, setServerResult] = useState<{ score: number; correct: number; total: number } | null>(null);

  useEffect(() => {
    if (quiz?.duration_seconds) setRemaining(quiz.duration_seconds);
  }, [quiz?.duration_seconds]);

  useEffect(() => {
    if (submitted || !remaining) return;
    const t = setInterval(() => setRemaining((r) => (r > 0 ? r - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [submitted, remaining]);

  useEffect(() => {
    if (remaining === 0 && quiz && !submitted && questions.length) {
      handleSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  const result = serverResult ?? { score: 0, correct: 0, total: questions.length };

  async function handleSubmit() {
    if (submitted) return;
    setSubmitted(true);
    if (!user || !quiz) return;

    // Snapshot pre-submission gamification state
    const [{ data: xpBefore }, { data: badgesBefore }] = await Promise.all([
      supabase.from("user_xp").select("total_xp, level").eq("user_id", user.id).maybeSingle(),
      supabase.from("user_badges").select("badge_id").eq("user_id", user.id),
    ]);
    const beforeBadgeIds = new Set((badgesBefore ?? []).map((b) => b.badge_id));

    const { data: submitData, error } = await supabase.rpc("submit_quiz_attempt", {
      _quiz_id: quiz.id,
      _answers: answers,
      _duration_seconds: quiz.duration_seconds - remaining,
    });
    if (error || !submitData) { toast.error("Couldn't save attempt: " + (error?.message ?? "unknown")); return; }
    const res = submitData as { score: number; correct_count: number; total_count: number; correct_answers: Record<string, number> };
    setCorrectMap(res.correct_answers ?? {});
    setServerResult({ score: Number(res.score), correct: res.correct_count, total: res.total_count });

    // Learning Engine: emit event + bump matching AI challenges + progress today's mission.
    void (async () => {
      const pct = res.total_count > 0 ? (res.correct_count / res.total_count) * 100 : 0;
      await recordLearningEvent({
        event_type: "quiz_attempted",
        source: "quiz",
        subject: quiz.subject_id ?? undefined,
        score: Math.round(pct),
        duration_seconds: quiz.duration_seconds - remaining,
        metadata: { quiz_id: quiz.id, correct: res.correct_count, total: res.total_count },
      });
      await bumpChallengeProgress("quiz");
      await syncMissionProgress();
    })();


    // Read post-trigger state
    const [{ data: xpAfter }, { data: streakRow }, { data: badgesAfter }, { data: dailyEvents }] = await Promise.all([
      supabase.from("user_xp").select("total_xp, level").eq("user_id", user.id).maybeSingle(),
      supabase.from("user_streaks").select("current_streak").eq("user_id", user.id).maybeSingle(),
      supabase.from("user_badges").select("badge_id, badges(name, icon, tier)").eq("user_id", user.id),
      supabase
        .from("xp_events")
        .select("amount, reason, metadata, created_at")
        .eq("user_id", user.id)
        .eq("reason", "daily_challenge")
        .gte("created_at", new Date(Date.now() - 10_000).toISOString()),
    ]);

    const newBadgeRows = (badgesAfter ?? []).filter((b) => !beforeBadgeIds.has(b.badge_id));
    const newBadges = newBadgeRows.map((b: any) => ({
      name: b.badges?.name ?? "Badge",
      icon: b.badges?.icon ?? null,
      tier: b.badges?.tier ?? null,
    }));

    let challengesCompleted: { title: string; xp_reward: number }[] = [];
    if (dailyEvents && dailyEvents.length) {
      const ids = dailyEvents.map((e: any) => e.metadata?.challenge_id).filter(Boolean);
      if (ids.length) {
        const { data: dcs } = await supabase
          .from("daily_challenges").select("id, title, xp_reward").in("id", ids);
        challengesCompleted = (dcs ?? []).map((d) => ({ title: d.title, xp_reward: d.xp_reward }));
      }
    }

    setReward({
      xpBefore: xpBefore?.total_xp ?? 0,
      xpAfter: xpAfter?.total_xp ?? 0,
      levelBefore: xpBefore?.level ?? 1,
      levelAfter: xpAfter?.level ?? 1,
      streak: streakRow?.current_streak ?? 0,
      correct: result.correct,
      total: result.total,
      newBadges,
      challengesCompleted,
    });
    setRewardOpen(true);
    toast.success(`Scored ${result.score} (${result.correct}/${result.total})`);
  }


  async function toggleBookmark(questionId: string) {
    if (!user) return;
    const { error } = await supabase.from("bookmarks").insert({ user_id: user.id, question_id: questionId });
    if (error && !error.message.includes("duplicate")) toast.error(error.message);
    else toast.success("Bookmarked");
  }

  if (!quiz) return <AppShell><div>Loading…</div></AppShell>;

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <AppShell>
      <RewardModal open={rewardOpen} onClose={() => setRewardOpen(false)} reward={reward} />

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading text-2xl font-bold">{quiz.title}</h1>
          <p className="text-sm text-muted-foreground">{questions.length} questions · +{quiz.marks_per_question} / -{quiz.negative_marking}</p>
        </div>
        {!submitted && (
          <div className="flex items-center gap-2 px-4 py-2 bg-brand-soft text-brand rounded-full font-mono font-bold">
            <Timer className="size-4" /> {mm}:{ss}
          </div>
        )}
      </div>

      {questions.length === 0 ? (
        <div className="bg-card border border-border rounded-3xl p-12 text-center">
          <p className="text-muted-foreground">No questions in this quiz yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => {
            const opts = (q.options as string[]) ?? [];
            const picked = answers[q.id];
            return (
              <div key={q.id} className="bg-card border border-border rounded-3xl p-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <h3 className="font-semibold"><span className="text-muted-foreground mr-2">Q{idx + 1}.</span>{q.question}</h3>
                  <button onClick={() => toggleBookmark(q.id)} className="text-muted-foreground hover:text-brand"><Bookmark className="size-4" /></button>
                </div>
                <div className="space-y-2">
                  {opts.map((opt, i) => {
                    const isPicked = picked === i;
                    const correct = correctMap[q.id] === i;
                    const showResult = submitted;
                    const tone = showResult
                      ? correct ? "border-success bg-success/10"
                      : isPicked ? "border-destructive bg-destructive/10"
                      : "border-border"
                      : isPicked ? "border-brand bg-brand-soft" : "border-border hover:border-brand/50";
                    return (
                      <button
                        key={i}
                        disabled={submitted}
                        onClick={() => setAnswers((a) => ({ ...a, [q.id]: i }))}
                        className={`w-full text-left px-4 py-3 border rounded-xl text-sm font-medium transition flex items-center justify-between ${tone}`}
                      >
                        <span>{opt}</span>
                        {showResult && correct && <Check className="size-4 text-success" />}
                        {showResult && isPicked && !correct && <X className="size-4 text-destructive" />}
                      </button>
                    );
                  })}
                </div>
                {submitted && q.explanation && (
                  <div className="mt-4 p-3 bg-muted rounded-xl text-sm text-muted-foreground"><strong className="text-foreground">Why:</strong> {q.explanation}</div>
                )}
              </div>
            );
          })}

          {!submitted ? (
            <button onClick={handleSubmit} className="w-full py-4 bg-brand text-brand-foreground font-bold rounded-2xl shadow-brand hover:scale-[1.01] transition">
              Submit quiz
            </button>
          ) : (
            <div className="bg-card border border-border rounded-3xl p-8 text-center">
              <div className="text-sm uppercase tracking-wider text-muted-foreground mb-2">Your score</div>
              <div className="font-heading text-5xl font-bold text-brand mb-2">{result.score}</div>
              <div className="text-muted-foreground mb-6">{result.correct} of {result.total} correct</div>
              <button onClick={() => navigate({ to: "/dashboard" })} className="px-6 py-3 bg-brand text-brand-foreground font-semibold rounded-full">
                Back to dashboard
              </button>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
