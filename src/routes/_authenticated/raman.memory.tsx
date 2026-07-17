import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { toast } from "sonner";
import {
  Brain, GraduationCap, BookOpen, Flame, Target, Plus, Pin, PinOff,
  Trash2, Pencil, Check, X, Sparkles, Info,
} from "lucide-react";
import { PageCanvas, PageHero, Section, Surface, EmptyState } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/raman/memory")({
  head: () => ({ meta: [{ title: "Raman Memory — Anusandhan" }] }),
  component: MemoryPage,
});

type MemoryRow = {
  id: string;
  content: string;
  category: string | null;
  pinned: boolean;
  created_at: string;
  updated_at: string;
};

function DerivedRow({ icon: Icon, label, value, source }: { icon: any; label: string; value: string; source: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-card p-4">
      <Icon className="size-4 text-primary mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="text-sm font-medium">{value}</div>
        <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
          <Info className="size-3" /> {source}
        </div>
      </div>
    </div>
  );
}

function MemoryPage() {
  const { user } = useAuth();
  const { exam, chapter, si } = useRamanContext();
  const qc = useQueryClient();

  const weakest = si?.mastery?.weak?.slice(0, 3).map((t) => t.title).join(", ") || "—";
  const strongest = si?.mastery?.strong?.slice(0, 3).map((t) => t.title).join(", ") || "—";
  const streak = si?.performance?.streak?.current ?? 0;

  const memoryQ = useQuery({
    queryKey: ["raman-memory", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("raman_user_memory")
        .select("*")
        .order("pinned", { ascending: false })
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MemoryRow[];
    },
  });

  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const invalidate = () => qc.invalidateQueries({ queryKey: ["raman-memory", user?.id] });

  const addM = useMutation({
    mutationFn: async (content: string) => {
      const { error } = await supabase.from("raman_user_memory").insert({ user_id: user!.id, content });
      if (error) throw error;
    },
    onSuccess: () => { setDraft(""); invalidate(); toast.success("Raman will remember that."); },
    onError: (e: any) => toast.error(e.message ?? "Couldn't save"),
  });
  const updateM = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<MemoryRow> }) => {
      const { error } = await supabase.from("raman_user_memory").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => invalidate(),
    onError: (e: any) => toast.error(e.message ?? "Couldn't update"),
  });
  const deleteM = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("raman_user_memory").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast.success("Forgotten."); },
    onError: (e: any) => toast.error(e.message ?? "Couldn't delete"),
  });

  const items = memoryQ.data ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center gap-2 mb-1">
          <Brain className="size-4 text-primary" />
          <h2 className="text-lg font-semibold">What Raman remembers about you</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Everything Raman knows, out in the open. Derived facts come from your activity. Personal notes are yours to control.
        </p>
      </div>

      {/* Learned Automatically */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="size-4 text-primary" />
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Learned automatically</h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <DerivedRow icon={GraduationCap} label="Current exam" value={exam?.name ?? "Not selected"}
            source={exam ? "From your Exam Hub selection." : "Pick an exam in Exam Hub."} />
          <DerivedRow icon={BookOpen} label="Current chapter" value={chapter?.label ?? "None yet"}
            source={chapter ? "Derived from your Classroom activity." : "Open a chapter in Classroom."} />
          <DerivedRow icon={Target} label="Weak topics" value={weakest}
            source="Computed from your recent quiz and practice performance." />
          <DerivedRow icon={Target} label="Strong topics" value={strongest}
            source="Computed from your recent quiz and practice performance." />
          <DerivedRow icon={Flame} label="Study streak" value={streak > 0 ? `${streak} days` : "—"}
            source="Counted from your daily learning events." />
        </div>
      </section>

      {/* Saved by You */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Pencil className="size-4 text-primary" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Saved by you</h3>
          </div>
          <span className="text-xs text-muted-foreground">{items.length} {items.length === 1 ? "note" : "notes"}</span>
        </div>

        <div className="rounded-2xl border border-border/60 bg-card p-4 mb-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="e.g. I prefer visual explanations. Explain math step by step."
            className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            rows={2}
          />
          <div className="flex justify-end mt-2">
            <button
              onClick={() => draft.trim() && addM.mutate(draft.trim())}
              disabled={!draft.trim() || addM.isPending}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              <Plus className="size-3.5" /> Remember this
            </button>
          </div>
        </div>

        {memoryQ.isLoading ? (
          <div className="text-sm text-muted-foreground">Loading…</div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
            Nothing saved yet. Add preferences, goals, or anything you want Raman to always keep in mind.
          </div>
        ) : (
          <ul className="space-y-2">
            {items.map((m) => (
              <li key={m.id} className="group rounded-xl border border-border/60 bg-card p-3">
                {editingId === m.id ? (
                  <div className="flex items-start gap-2">
                    <textarea
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="flex-1 resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm"
                      rows={2}
                    />
                    <button
                      onClick={() => {
                        updateM.mutate({ id: m.id, patch: { content: editingText.trim() } });
                        setEditingId(null);
                      }}
                      className="p-1.5 rounded-md hover:bg-muted text-primary"
                      title="Save"
                    >
                      <Check className="size-4" />
                    </button>
                    <button onClick={() => setEditingId(null)} className="p-1.5 rounded-md hover:bg-muted" title="Cancel">
                      <X className="size-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    {m.pinned && <Pin className="size-3.5 text-amber-500 mt-1 shrink-0" />}
                    <p className="flex-1 text-sm leading-relaxed">{m.content}</p>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={() => updateM.mutate({ id: m.id, patch: { pinned: !m.pinned } })}
                        className="p-1.5 rounded-md hover:bg-muted"
                        title={m.pinned ? "Unpin" : "Pin"}
                      >
                        {m.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                      </button>
                      <button
                        onClick={() => { setEditingId(m.id); setEditingText(m.content); }}
                        className="p-1.5 rounded-md hover:bg-muted"
                        title="Edit"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        onClick={() => { if (confirm("Forget this?")) deleteM.mutate(m.id); }}
                        className="p-1.5 rounded-md hover:bg-muted text-rose-500"
                        title="Forget"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
