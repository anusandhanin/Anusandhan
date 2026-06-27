import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarRange, Plus, Sparkles, Check, Target } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/ai/study-planner")({
  head: () => ({ meta: [{ title: "AI Study Planner — Anusandhan" }] }),
  component: StudyPlanner,
});

function StudyPlanner() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ title: "", goal: "", minutes: 30, end_date: "" });

  const { data: plans = [] } = useQuery({
    queryKey: ["plans", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("study_plans").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const [activePlan, setActivePlan] = useState<string | null>(null);
  const currentPlan = plans.find((p) => p.id === activePlan) ?? plans[0];

  const { data: items = [] } = useQuery({
    queryKey: ["plan-items", currentPlan?.id],
    enabled: !!currentPlan,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_plan_items")
        .select("*")
        .eq("plan_id", currentPlan!.id)
        .order("scheduled_date");
      if (error) throw error;
      return data;
    },
  });

  const createPlan = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("study_plans").insert({
        user_id: user!.id,
        title: form.title,
        goal: form.goal,
        minutes_per_day: form.minutes,
        end_date: form.end_date || null,
        ai_generated: false,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setShowNew(false);
      setForm({ title: "", goal: "", minutes: 30, end_date: "" });
      qc.invalidateQueries({ queryKey: ["plans"] });
    },
  });

  const toggleItem = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      await supabase.from("study_plan_items").update({ completed }).eq("id", id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["plan-items"] }),
  });

  const done = items.filter((i) => i.completed).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  return (
    <AppShell>
      <header className="mb-6 flex items-start justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-2xl bg-brand-soft text-brand grid place-items-center">
            <CalendarRange className="size-6" />
          </div>
          <div>
            <h1 className="font-heading text-3xl font-bold">AI Study Planner</h1>
            <p className="text-muted-foreground text-sm">Personalized plans that adapt to your pace.</p>
          </div>
        </div>
        <button
          onClick={() => setShowNew((v) => !v)}
          className="px-4 py-2.5 bg-brand text-brand-foreground rounded-xl font-semibold text-sm flex items-center gap-2 hover:opacity-90 transition"
        >
          <Plus className="size-4" /> New plan
        </button>
      </header>

      {showNew && (
        <div className="bg-card border border-border rounded-3xl p-6 mb-6 animate-in fade-in slide-in-from-top-2">
          <h3 className="font-heading font-bold mb-4 flex items-center gap-2">
            <Sparkles className="size-4 text-brand" /> Plan details
          </h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <input
              placeholder="Plan title (e.g. JEE Physics Sprint)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="px-4 py-3 bg-surface border border-border rounded-xl text-sm sm:col-span-2"
            />
            <input
              placeholder="Goal (e.g. master mechanics in 4 weeks)"
              value={form.goal}
              onChange={(e) => setForm({ ...form, goal: e.target.value })}
              className="px-4 py-3 bg-surface border border-border rounded-xl text-sm sm:col-span-2"
            />
            <input
              type="number"
              min={10}
              placeholder="Minutes/day"
              value={form.minutes}
              onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })}
              className="px-4 py-3 bg-surface border border-border rounded-xl text-sm"
            />
            <input
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              className="px-4 py-3 bg-surface border border-border rounded-xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <button onClick={() => setShowNew(false)} className="px-4 py-2 text-sm font-semibold text-muted-foreground">Cancel</button>
            <button
              onClick={() => createPlan.mutate()}
              disabled={!form.title.trim()}
              className="px-5 py-2 bg-brand text-brand-foreground rounded-xl font-semibold text-sm disabled:opacity-50"
            >
              Create plan
            </button>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-[280px_1fr] gap-6">
        <aside className="space-y-2">
          {plans.map((p) => {
            const active = (currentPlan?.id === p.id);
            return (
              <button
                key={p.id}
                onClick={() => setActivePlan(p.id)}
                className={`w-full text-left p-4 rounded-2xl border transition ${active ? "bg-brand text-brand-foreground border-brand" : "bg-card border-border hover:border-brand"}`}
              >
                <div className="font-bold text-sm truncate">{p.title}</div>
                <div className={`text-xs mt-1 ${active ? "opacity-80" : "text-muted-foreground"}`}>
                  {p.minutes_per_day} min/day • {p.status}
                </div>
              </button>
            );
          })}
          {!plans.length && (
            <div className="text-center text-sm text-muted-foreground p-8 border border-dashed border-border rounded-2xl">
              Create your first study plan.
            </div>
          )}
        </aside>

        {currentPlan && (
          <div className="bg-card border border-border rounded-3xl p-6">
            <div className="flex items-start justify-between mb-4 gap-4">
              <div>
                <h2 className="font-heading text-2xl font-bold">{currentPlan.title}</h2>
                {currentPlan.goal && <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1.5"><Target className="size-3.5" />{currentPlan.goal}</p>}
              </div>
              <div className="text-right">
                <div className="text-3xl font-heading font-bold text-brand">{pct}%</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Complete</div>
              </div>
            </div>
            <div className="h-2 bg-surface rounded-full overflow-hidden mb-6">
              <div className="h-full bg-brand transition-all" style={{ width: `${pct}%` }} />
            </div>

            <div className="space-y-2">
              {items.map((it) => (
                <label key={it.id} className="flex items-center gap-3 p-3 bg-surface border border-border rounded-xl cursor-pointer hover:border-brand transition">
                  <button
                    onClick={() => toggleItem.mutate({ id: it.id, completed: !it.completed })}
                    className={`size-6 rounded-lg grid place-items-center shrink-0 ${it.completed ? "bg-brand text-brand-foreground" : "border border-border"}`}
                  >
                    {it.completed && <Check className="size-3.5" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-semibold ${it.completed ? "line-through text-muted-foreground" : ""}`}>{it.title}</div>
                    <div className="text-xs text-muted-foreground">{it.scheduled_date} • {it.duration_minutes} min</div>
                  </div>
                </label>
              ))}
              {!items.length && (
                <div className="text-center text-sm text-muted-foreground p-8 border border-dashed border-border rounded-xl">
                  <Sparkles className="size-5 mx-auto mb-2 text-brand" />
                  AI will populate scheduled study items once connected.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
