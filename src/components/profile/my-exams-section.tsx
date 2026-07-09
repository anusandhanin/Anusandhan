// Profile → My Exams: primary + secondary + append-only history.
// Change primary / add secondary / remove secondary — all via server functions.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  GraduationCap, Star, Plus, Trash2, History, X, ChevronRight, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import {
  getMyExamPreferences,
  setPrimaryExam,
  addSecondaryExam,
  removeExam,
} from "@/lib/exam.functions";
import { ExamPicker, type PickedExam } from "@/components/exams/exam-picker";

type Mode = null | "change_primary" | "add_secondary";

export function MyExamsSection() {
  const qc = useQueryClient();
  const getPrefs = useServerFn(getMyExamPreferences);
  const setPrimary = useServerFn(setPrimaryExam);
  const addSecondary = useServerFn(addSecondaryExam);
  const remove = useServerFn(removeExam);

  const [mode, setMode] = useState<Mode>(null);
  const [pending, setPending] = useState<PickedExam | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["my-exam-prefs"],
    queryFn: () => getPrefs(),
  });

  function invalidate() {
    qc.invalidateQueries({ queryKey: ["my-exam-prefs"] });
    qc.invalidateQueries({ queryKey: ["exam-profile"] });
    qc.invalidateQueries({ queryKey: ["profile-onboarding-full"] });
  }

  const changePrimaryMut = useMutation({
    mutationFn: (examId: string) => setPrimary({ data: { examId } }),
    onSuccess: () => {
      toast.success("Primary exam updated");
      setMode(null);
      setPending(null);
      invalidate();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const addSecondaryMut = useMutation({
    mutationFn: (examId: string) => addSecondary({ data: { examId } }),
    onSuccess: () => {
      toast.success("Exam added");
      setMode(null);
      setPending(null);
      invalidate();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const removeMut = useMutation({
    mutationFn: (examId: string) => remove({ data: { examId } }),
    onSuccess: () => {
      toast.success("Exam removed");
      invalidate();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const primary = data?.primary ?? null;
  const secondary = data?.secondary ?? [];
  const history = data?.history ?? [];
  const excludeIds = [
    ...(primary ? [primary.id] : []),
    ...secondary.map((s) => s.id),
  ];

  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <GraduationCap className="size-5 text-brand shrink-0" />
        <div className="font-heading font-extrabold text-lg truncate">My exams</div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-6 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
        </div>
      ) : (
        <div className="space-y-3">
          {/* Primary */}
          <div className="rounded-2xl border border-indigo-200/70 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-950/40 dark:to-violet-950/40 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-300">
                  <Star className="size-3.5 fill-current" /> Primary exam
                </div>
                <div className="mt-1 font-heading text-lg font-extrabold truncate">
                  {primary ? (primary.short_name ?? primary.name) : "Not set"}
                </div>
                {primary?.short_name && primary.short_name !== primary.name && (
                  <div className="text-xs text-muted-foreground truncate">{primary.name}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMode("change_primary")}
                className="px-3 h-9 rounded-lg bg-white/70 dark:bg-slate-900/60 border border-border text-xs font-bold hover:bg-white shrink-0"
              >
                {primary ? "Change" : "Choose"}
              </button>
            </div>
          </div>

          {/* Secondary */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Other exams
              </div>
              <button
                type="button"
                onClick={() => setMode("add_secondary")}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-300 inline-flex items-center gap-1 hover:underline"
              >
                <Plus className="size-3.5" /> Add
              </button>
            </div>
            {secondary.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Preparing for more than one exam? Add them here so we can surface relevant
                notifications and practice sets.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {secondary.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {s.short_name ?? s.name}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => changePrimaryMut.mutate(s.id)}
                        title="Make primary"
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground"
                      >
                        <Star className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeMut.mutate(s.id)}
                        title="Remove"
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* History */}
          {history.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer list-none flex items-center gap-1.5 text-xs font-semibold text-muted-foreground py-2 select-none">
                <History className="size-3.5" /> Exam history
                <ChevronRight className="size-3.5 ml-auto motion-safe:transition group-open:rotate-90" />
              </summary>
              <ul className="mt-1 space-y-1 text-xs">
                {history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-2 py-1">
                    <span className="truncate">
                      <span className="font-semibold">
                        {h.exam?.short_name ?? h.exam?.name ?? "Unknown exam"}
                      </span>
                      <span className="text-muted-foreground">
                        {" · "}
                        {h.kind === "primary_set"
                          ? "Set as primary"
                          : h.kind === "secondary_added"
                          ? "Added as secondary"
                          : "Removed"}
                      </span>
                    </span>
                    <span className="text-muted-foreground tabular-nums shrink-0">
                      {new Date(h.changed_at).toLocaleDateString(undefined, {
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {mode && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
          onClick={() => {
            setMode(null);
            setPending(null);
          }}
        >
          <div
            className="w-full sm:max-w-lg bg-card rounded-t-3xl sm:rounded-3xl border border-border shadow-2xl p-5 max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-heading text-xl font-extrabold">
                {mode === "change_primary" ? "Choose your primary exam" : "Add another exam"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setMode(null);
                  setPending(null);
                }}
                className="size-8 grid place-items-center rounded-lg hover:bg-muted"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>

            <p className="text-xs text-muted-foreground mb-3">
              {mode === "change_primary"
                ? "This personalizes your dashboard, notifications, PYQs, mocks, and study plans. Your previous exam history is preserved."
                : "Secondary exams surface alongside your primary one but don't override personalization."}
            </p>

            <ExamPicker
              value={pending}
              onChange={setPending}
              excludeIds={mode === "add_secondary" ? excludeIds : []}
            />

            <div className="mt-4 pt-3 border-t border-border flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode(null);
                  setPending(null);
                }}
                className="px-4 h-10 rounded-xl text-sm font-semibold text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!pending || changePrimaryMut.isPending || addSecondaryMut.isPending}
                onClick={() => {
                  if (!pending) return;
                  if (mode === "change_primary") changePrimaryMut.mutate(pending.id);
                  else addSecondaryMut.mutate(pending.id);
                }}
                className="px-5 h-10 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-bold shadow-md disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {(changePrimaryMut.isPending || addSecondaryMut.isPending) && (
                  <Loader2 className="size-3.5 animate-spin" />
                )}
                {mode === "change_primary" ? "Switch primary" : "Add exam"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
