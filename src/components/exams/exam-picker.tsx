// Rich exam picker: search + category groups, "Choose Another Exam" custom option.
// Used in onboarding and in Profile → My Exams.

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search, Plus, Loader2, Check, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { createCustomExam } from "@/lib/exam.functions";
import { toast } from "sonner";

export type PickedExam = { id: string; name: string; short_name: string | null };

export function ExamPicker({
  value,
  onChange,
  excludeIds = [],
  onClose,
}: {
  value?: PickedExam | null;
  onChange: (exam: PickedExam) => void;
  excludeIds?: string[];
  onClose?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [creating, setCreating] = useState(false);
  const createCustom = useServerFn(createCustomExam);

  const { data, isLoading } = useQuery({
    queryKey: ["exam-picker-catalog"],
    queryFn: async () => {
      const [cats, exams] = await Promise.all([
        supabase
          .from("exam_categories")
          .select("id, slug, name, sort_order")
          .order("sort_order", { ascending: true }),
        supabase
          .from("exams")
          .select("id, name, short_name, category_id, source, sort_order")
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true }),
      ]);
      return { cats: cats.data ?? [], exams: exams.data ?? [] };
    },
    staleTime: 60_000,
  });

  const groups = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    const catById = new Map(data.cats.map((c) => [c.id, c]));
    const buckets = new Map<string, { cat: (typeof data.cats)[number]; items: typeof data.exams }>();
    for (const e of data.exams) {
      if (excludeIds.includes(e.id)) continue;
      if (q && !`${e.name} ${e.short_name ?? ""}`.toLowerCase().includes(q)) continue;
      const cat = catById.get(e.category_id);
      if (!cat) continue;
      const b = buckets.get(cat.id) ?? { cat, items: [] };
      b.items.push(e);
      buckets.set(cat.id, b);
    }
    return [...buckets.values()].sort((a, b) => a.cat.sort_order - b.cat.sort_order);
  }, [data, query, excludeIds]);

  async function handleCreateCustom() {
    const name = customName.trim();
    if (name.length < 2) return;
    setCreating(true);
    try {
      const res = await createCustom({ data: { name } });
      onChange({ id: res.examId, name: res.name, short_name: null });
      setShowCustom(false);
      setCustomName("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't create custom exam");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exams (e.g. UPSC, SSC CGL, RRB NTPC)…"
            aria-label="Search exams"
            className="w-full h-11 pl-9 pr-3 rounded-xl border border-border bg-background text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="size-11 grid place-items-center rounded-xl border border-border hover:bg-muted"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div className="max-h-[55vh] overflow-y-auto pr-1 space-y-5">
        {isLoading && (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        )}
        {!isLoading && groups.length === 0 && !showCustom && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No matches. Add it as a custom exam below.
          </p>
        )}
        {groups.map((g) => (
          <section key={g.cat.id}>
            <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
              {g.cat.name}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {g.items.map((e) => {
                const active = value?.id === e.id;
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => onChange({ id: e.id, name: e.name, short_name: e.short_name })}
                    className={`min-h-12 px-3 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-2 motion-safe:transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200 dark:border-indigo-400"
                        : "border-border bg-card hover:bg-muted"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{e.short_name ?? e.name}</span>
                      {e.short_name && e.short_name !== e.name && (
                        <span className="block text-[11px] font-normal text-muted-foreground truncate">
                          {e.name}
                        </span>
                      )}
                    </span>
                    {active && <Check className="size-4 shrink-0" />}
                    {e.source === "custom" && !active && (
                      <span className="text-[10px] font-bold uppercase text-muted-foreground shrink-0">
                        Custom
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        <section className="pt-2">
          {!showCustom ? (
            <button
              type="button"
              onClick={() => setShowCustom(true)}
              className="w-full min-h-12 px-3 rounded-xl border-2 border-dashed border-border hover:border-indigo-400 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Plus className="size-4" /> Choose Another Exam
            </button>
          ) : (
            <div className="rounded-xl border border-border bg-muted/40 p-3">
              <label className="text-xs font-semibold text-muted-foreground">
                Enter your exam name
              </label>
              <input
                type="text"
                autoFocus
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Rajasthan Patwari Recruitment"
                maxLength={120}
                className="mt-2 w-full h-11 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCustom(false);
                    setCustomName("");
                  }}
                  className="px-3 h-9 rounded-lg text-sm font-semibold text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={creating || customName.trim().length < 2}
                  onClick={handleCreateCustom}
                  className="px-4 h-9 rounded-lg bg-indigo-600 text-white text-sm font-bold disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {creating ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  Add exam
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
