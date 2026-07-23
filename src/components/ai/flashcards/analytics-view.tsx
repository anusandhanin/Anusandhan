import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Brain, TrendingUp, ShieldCheck, AlertTriangle, Target, Sparkles, Loader2, ArrowLeft, GraduationCap, CalendarDays } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { estimateRetention } from "@/lib/srs";

type Review = any;
type Deck = any;
type Card = any;

function pct(n: number) { return `${Math.round(n * 100)}%`; }
function clamp(n: number, lo = 0, hi = 1) { return Math.max(lo, Math.min(hi, n)); }

export function FlashcardsAnalytics({ onExit }: { onExit: () => void }) {
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["fc-analytics", user?.id],
    enabled: !!user,
    staleTime: 2 * 60_000,
    gcTime: 10 * 60_000,
    queryFn: async () => {
      const [decks, cards, reviews] = await Promise.all([
        supabase.from("ai_flashcard_decks").select("id,title,subject").eq("user_id", user!.id),
        supabase.from("ai_flashcards").select("id,deck_id"),
        supabase
          .from("ai_flashcard_reviews")
          .select("card_id,correct_count,incorrect_count,stability,interval_days,retention,last_reviewed_at")
          .eq("user_id", user!.id),
      ]);
      return {
        decks: (decks.data ?? []) as Deck[],
        cards: (cards.data ?? []) as Card[],
        reviews: (reviews.data ?? []) as Review[],
      };
    },
  });

  const stats = useMemo(() => {
    if (!data) return null;
    const { decks, cards, reviews } = data;
    const deckById = new Map(decks.map((d) => [d.id, d]));
    const deckByCard = new Map(cards.map((c) => [c.id, c.deck_id]));

    const now = Date.now();
    const totalReviews = reviews.reduce((s: number, r: any) => s + (r.correct_count || 0) + (r.incorrect_count || 0), 0);
    const totalCorrect = reviews.reduce((s: number, r: any) => s + (r.correct_count || 0), 0);
    const accuracy = totalReviews ? totalCorrect / totalReviews : 0;

    // Memory strength = normalised avg stability (cap 60d = 1.0)
    const stabilities = reviews.map((r: any) => Number(r.stability) || 0);
    const avgStability = stabilities.length ? stabilities.reduce((a: number, b: number) => a + b, 0) / stabilities.length : 0;
    const memoryStrength = clamp(avgStability / 60);

    // Current retention for each reviewed card
    const retentions = reviews.map((r: any) => {
      if (r.last_reviewed_at) {
        return estimateRetention({
          last_reviewed_at: r.last_reviewed_at,
          stability: Number(r.stability) || Number(r.interval_days) || 1,
          interval_days: Number(r.interval_days) || 1,
        });
      }
      return Number(r.retention) || 0.9;
    });
    const avgRetention = retentions.length ? retentions.reduce((a: number, b: number) => a + b, 0) / retentions.length : 0;

    // Forgetting risk = share of reviewed cards below 70% retention
    const atRisk = retentions.filter((v: number) => v < 0.7).length;
    const forgetRisk = retentions.length ? atRisk / retentions.length : 0;

    // Per-subject retention
    const bySubject = new Map<string, { total: number; ret: number; correct: number; reviews: number }>();
    for (const r of reviews) {
      const deckId = deckByCard.get(r.card_id);
      const subject = (deckById.get(deckId) as any)?.subject || "General";
      const cur = bySubject.get(subject) ?? { total: 0, ret: 0, correct: 0, reviews: 0 };
      const ret = r.last_reviewed_at
        ? estimateRetention({ last_reviewed_at: r.last_reviewed_at, stability: Number(r.stability) || Number(r.interval_days) || 1 })
        : (Number(r.retention) || 0.9);
      cur.ret += ret;
      cur.total += 1;
      cur.correct += r.correct_count || 0;
      cur.reviews += (r.correct_count || 0) + (r.incorrect_count || 0);
      bySubject.set(subject, cur);
    }
    const subjectRows = [...bySubject.entries()].map(([subject, v]) => ({
      subject,
      retention: v.total ? v.ret / v.total : 0,
      accuracy: v.reviews ? v.correct / v.reviews : 0,
      count: v.total,
    })).sort((a, b) => b.count - a.count);

    // Per-deck topics (weak vs strong)
    const byDeck = new Map<string, { title: string; ret: number; total: number }>();
    for (let i = 0; i < reviews.length; i++) {
      const r = reviews[i];
      const deckId = deckByCard.get(r.card_id);
      const deck: any = deckById.get(deckId);
      if (!deck) continue;
      const cur = byDeck.get(deckId) ?? { title: deck.title, ret: 0, total: 0 };
      cur.ret += retentions[i];
      cur.total += 1;
      byDeck.set(deckId, cur);
    }
    const topicRows = [...byDeck.values()]
      .filter((t) => t.total >= 3)
      .map((t) => ({ title: t.title, retention: t.ret / t.total, count: t.total }));
    const weakest = [...topicRows].sort((a, b) => a.retention - b.retention).slice(0, 5);
    const strongest = [...topicRows].sort((a, b) => b.retention - a.retention).slice(0, 5);

    // Weekly / monthly trends by day
    function bucketByDay(days: number) {
      const buckets: { date: string; count: number }[] = [];
      for (let d = days - 1; d >= 0; d--) {
        const dt = new Date(now - d * 86400000);
        buckets.push({ date: dt.toISOString().slice(0, 10), count: 0 });
      }
      const idxByDate = new Map(buckets.map((b, i) => [b.date, i]));
      for (const r of reviews) {
        if (!r.last_reviewed_at) continue;
        const key = new Date(r.last_reviewed_at).toISOString().slice(0, 10);
        const i = idxByDate.get(key);
        if (i != null) buckets[i].count += 1;
      }
      return buckets;
    }
    const weekly = bucketByDay(7);
    const monthly = bucketByDay(30);

    // Review consistency = share of last 14 days with ≥1 review
    const last14 = bucketByDay(14);
    const consistency = last14.filter((b) => b.count > 0).length / 14;

    // Exam readiness (composite)
    const readiness = clamp(
      0.4 * avgRetention + 0.25 * memoryStrength + 0.2 * accuracy + 0.15 * consistency,
    );

    return {
      totals: { decks: decks.length, cards: cards.length, reviews: totalReviews },
      accuracy, memoryStrength, avgRetention, forgetRisk, atRiskCount: atRisk,
      subjectRows, weakest, strongest, weekly, monthly, consistency, readiness,
    };
  }, [data]);

  if (isLoading || !stats) {
    return (
      <div className="text-center py-20">
        <Loader2 className="size-8 mx-auto animate-spin text-brand mb-3" />
        <p className="text-muted-foreground text-sm">Crunching your memory analytics…</p>
      </div>
    );
  }

  const empty = stats.totals.reviews === 0;

  return (
    <div>
      <header className="flex items-center justify-between gap-3 mb-6">
        <button onClick={onExit} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground min-h-11 px-2 -ml-2 rounded-lg">
          <ArrowLeft className="size-4" /> Back
        </button>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <h1 className="font-heading text-2xl font-bold">Memory Analytics</h1>
          <p className="text-muted-foreground text-xs">How well your knowledge is holding, per subject and topic.</p>
        </div>
      </header>

      {empty ? (
        <div className="bg-card border border-dashed border-border rounded-3xl p-10 text-center">
          <Brain className="size-10 mx-auto text-brand mb-3" />
          <h2 className="font-heading text-lg font-bold mb-1">No review data yet</h2>
          <p className="text-muted-foreground text-sm">Review a few cards and come back — analytics will appear here.</p>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <BigStat icon={Brain}       tone="brand"   label="Memory strength"   value={pct(stats.memoryStrength)} sub={`avg stability`} />
            <BigStat icon={ShieldCheck} tone="success" label="Retention"         value={pct(stats.avgRetention)}   sub={`across ${stats.totals.reviews} reviews`} />
            <BigStat icon={AlertTriangle} tone="warning" label="Forgetting risk" value={pct(stats.forgetRisk)}     sub={`${stats.atRiskCount} cards <70%`} />
            <BigStat icon={GraduationCap} tone="purple" label="Exam readiness"   value={pct(stats.readiness)}      sub={`composite score`} />
            <BigStat icon={Target}      tone="brand"   label="Review accuracy"   value={pct(stats.accuracy)} sub={`${stats.totals.reviews} rated`} />
            <BigStat icon={CalendarDays} tone="success" label="Consistency"      value={pct(stats.consistency)} sub={`last 14 days`} />
            <BigStat icon={Sparkles}    tone="purple"  label="Cards tracked"     value={String(stats.totals.cards)} sub={`${stats.totals.decks} decks`} />
            <BigStat icon={TrendingUp}  tone="warning" label="Reviews this week" value={String(stats.weekly.reduce((s, b) => s + b.count, 0))} sub={`~${Math.round(stats.weekly.reduce((s, b) => s + b.count, 0) / 7)}/day`} />
          </section>

          <section className="grid gap-4 md:grid-cols-2 mb-6">
            <TrendCard title="Weekly trend" data={stats.weekly} />
            <TrendCard title="Monthly trend" data={stats.monthly} />
          </section>

          <section className="grid gap-4 md:grid-cols-2 mb-6">
            <TopicList title="Weakest topics" rows={stats.weakest} tone="warning" emptyLabel="Not enough reviews to detect weak topics yet." />
            <TopicList title="Strongest topics" rows={stats.strongest} tone="success" emptyLabel="Not enough reviews to detect strong topics yet." />
          </section>

          <section className="mb-8 rounded-2xl border border-border bg-card">
            <div className="p-4 border-b border-border flex items-center gap-2">
              <div className="font-heading text-sm font-bold">Retention by subject</div>
              <span className="text-[11px] text-muted-foreground">Higher is better</span>
            </div>
            {stats.subjectRows.length === 0 ? (
              <div className="p-6 text-sm text-muted-foreground text-center">No subject data yet.</div>
            ) : (
              <ul className="divide-y divide-border">
                {stats.subjectRows.map((s) => (
                  <li key={s.subject} className="p-4 grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{s.subject}</div>
                      <div className="mt-1.5 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full ${s.retention > 0.8 ? "bg-success" : s.retention > 0.6 ? "bg-brand" : "bg-warning"}`}
                          style={{ width: `${Math.round(s.retention * 100)}%` }}
                        />
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {s.count} card{s.count === 1 ? "" : "s"} · accuracy {pct(s.accuracy)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-heading text-lg font-bold">{pct(s.retention)}</div>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">retention</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function BigStat({ icon: Icon, tone, label, value, sub }: any) {
  const tones: Record<string, string> = {
    brand: "from-brand/15 to-brand/5 text-brand",
    purple: "from-purple-500/15 to-purple-500/5 text-purple-500",
    success: "from-success/15 to-success/5 text-success",
    warning: "from-warning/15 to-warning/5 text-warning",
  };
  return (
    <div className={`p-4 rounded-2xl border border-border bg-gradient-to-br ${tones[tone]}`}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider font-bold opacity-80">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className="font-heading text-2xl font-bold mt-1 text-foreground">{value}</div>
      <div className="text-[10px] mt-0.5 opacity-70">{sub}</div>
    </div>
  );
}

function TrendCard({ title, data }: { title: string; data: { date: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="font-heading text-sm font-bold">{title}</div>
        <div className="text-[11px] text-muted-foreground">{data.reduce((s, d) => s + d.count, 0)} reviews</div>
      </div>
      <div className="flex items-end gap-1 h-24" role="img" aria-label={`${title} bar chart`}>
        {data.map((d) => (
          <div key={d.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
            <div
              className="w-full rounded-t bg-gradient-to-t from-brand to-purple-500 min-h-[2px] transition-[height]"
              style={{ height: `${(d.count / max) * 100}%` }}
              title={`${d.date}: ${d.count}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
        <span>{data[0]?.date.slice(5)}</span>
        <span>today</span>
      </div>
    </div>
  );
}

function TopicList({ title, rows, tone, emptyLabel }: { title: string; rows: { title: string; retention: number; count: number }[]; tone: "warning" | "success"; emptyLabel: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="p-4 border-b border-border font-heading text-sm font-bold">{title}</div>
      {rows.length === 0 ? (
        <div className="p-4 text-xs text-muted-foreground">{emptyLabel}</div>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.title} className="p-3 grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
              <div className="min-w-0">
                <div className="font-semibold text-sm truncate">{r.title}</div>
                <div className="text-[11px] text-muted-foreground">{r.count} cards</div>
              </div>
              <div className={`text-sm font-bold ${tone === "warning" ? "text-warning" : "text-success"}`}>
                {pct(r.retention)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
