// PYQ Candidate Review — /admin/pyq-review
//
// Admins triage past-year questions the ingestion pipeline extracted from
// documents tagged as PYQ papers. Filter, inspect, promote to the PYQ Bank,
// or skip. Every action is a real backend call — no placeholders.

import { useMemo, useState } from "react";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ShieldCheck,
  FileText,
  BookOpen,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCcw,
  Filter,
  Search,
  Sparkles,
  ArrowUpRight,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/state";
import { supabase } from "@/integrations/supabase/client";
import {
  listPyqCandidates,
  pyqCandidateFacets,
  promotePyqCandidate,
  skipPyqCandidate,
  bulkPromotePyqCandidates,
  listExamsForPromotion,
  type PyqCandidate,
} from "@/lib/pyq-review.functions";

export const Route = createFileRoute("/_authenticated/admin/pyq-review")({
  head: () => ({
    meta: [
      { title: "PYQ Review · Admin · Anusandhan" },
      {
        name: "description",
        content:
          "Triage extracted past-year questions and promote them to the PYQ Intelligence bank.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const userId = (context as { user?: { id: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8">
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Couldn't load PYQ Review</h2>
            <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
            <Button
              className="mt-4"
              onClick={() => {
                reset();
                router.invalidate();
              }}
            >
              Try again
            </Button>
          </Card>
        </div>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell>
      <div className="p-8">Not found.</div>
    </AppShell>
  ),
  component: PyqReviewPage,
});

const PROMO_META: Record<
  "pending" | "promoted" | "skipped",
  { label: string; tone: string }
> = {
  pending: { label: "Pending", tone: "bg-warning/10 text-warning" },
  promoted: { label: "Promoted", tone: "bg-success/10 text-success" },
  skipped: { label: "Skipped", tone: "bg-muted text-muted-foreground" },
};

function PyqReviewPage() {
  const listFn = useServerFn(listPyqCandidates);
  const facetsFn = useServerFn(pyqCandidateFacets);
  const promoteFn = useServerFn(promotePyqCandidate);
  const bulkFn = useServerFn(bulkPromotePyqCandidates);
  const skipFn = useServerFn(skipPyqCandidate);
  const examsFn = useServerFn(listExamsForPromotion);
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [exam, setExam] = useState<string | undefined>();
  const [subject, setSubject] = useState<string | undefined>();
  const [year, setYear] = useState<number | undefined>();
  const [reviewStatus, setReviewStatus] = useState<string | undefined>();
  const [promotionStatus, setPromotionStatus] = useState<
    "pending" | "promoted" | "skipped" | undefined
  >("pending");
  const [selected, setSelected] = useState<PyqCandidate | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const facets = useQuery({
    queryKey: ["pyq-review-facets"],
    queryFn: () => facetsFn(),
  });
  const exams = useQuery({
    queryKey: ["pyq-review-exams"],
    queryFn: () => examsFn(),
  });

  const filters = { exam, subject, year, reviewStatus, promotionStatus, search };
  const list = useQuery({
    queryKey: ["pyq-review-list", filters],
    queryFn: () =>
      listFn({
        data: {
          exam: exam || undefined,
          subject: subject || undefined,
          year,
          reviewStatus: reviewStatus as
            | "pending_review"
            | "approved"
            | "published"
            | "rejected"
            | "archived"
            | undefined,
          promotionStatus,
          search: search || undefined,
          limit: 100,
          offset: 0,
        },
      }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["pyq-review-list"] });
    qc.invalidateQueries({ queryKey: ["pyq-review-facets"] });
  };

  const promote = useMutation({
    mutationFn: (v: { itemId: string; examId?: string }) =>
      promoteFn({ data: { itemId: v.itemId, examId: v.examId } }),
    onSuccess: () => {
      toast.success("Promoted to PYQ Bank");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Promotion failed"),
  });
  const skip = useMutation({
    mutationFn: (itemId: string) => skipFn({ data: { itemId, skip: true } }),
    onSuccess: () => {
      toast.success("Marked as skipped");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Skip failed"),
  });
  const unskip = useMutation({
    mutationFn: (itemId: string) => skipFn({ data: { itemId, skip: false } }),
    onSuccess: () => {
      toast.success("Reopened");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Reopen failed"),
  });
  const bulk = useMutation({
    mutationFn: (ids: string[]) => bulkFn({ data: { itemIds: ids } }),
    onSuccess: (r) => {
      toast.success(`Promoted ${r.succeeded}/${r.total}${r.failed ? ` (${r.failed} failed)` : ""}`);
      setSelectedIds(new Set());
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Bulk promotion failed"),
  });

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;

  const selectableIds = useMemo(
    () => items.filter((i) => i.promotion_status === "pending").map((i) => i.id),
    [items],
  );
  const allSelected =
    selectableIds.length > 0 && selectableIds.every((id) => selectedIds.has(id));
  const toggleAll = () => {
    setSelectedIds(new Set(allSelected ? [] : selectableIds));
  };
  const toggleOne = (id: string) => {
    const n = new Set(selectedIds);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setSelectedIds(n);
  };

  const clearFilters = () => {
    setExam(undefined);
    setSubject(undefined);
    setYear(undefined);
    setReviewStatus(undefined);
    setPromotionStatus("pending");
    setSearch("");
  };

  return (
    <AppShell>
      <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <ShieldCheck className="size-3.5" /> Admin · PYQ Intelligence
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold mt-1">
              PYQ Candidate Review
            </h1>
            <p className="text-muted-foreground max-w-2xl mt-1">
              Review past-year questions extracted from PYQ papers, then promote
              them into the intelligence bank powering Raman, Mock Tests,
              Quizzes, Revision, and the Planner.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/admin/pipeline">
              <Button variant="outline" size="sm">
                <FileText className="size-3.5 mr-1.5" />
                Ingestion Pipeline
              </Button>
            </Link>
            <Button size="sm" variant="ghost" onClick={() => invalidate()}>
              <RefreshCcw className="size-3.5 mr-1.5" />
              Refresh
            </Button>
          </div>
        </header>

        {/* Counts */}
        <div className="grid grid-cols-3 gap-3">
          {(["pending", "promoted", "skipped"] as const).map((k) => {
            const c = facets.data?.counts[k] ?? 0;
            const active = promotionStatus === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setPromotionStatus(active ? undefined : k)}
                className={`text-left rounded-xl border p-4 transition ${
                  active ? "border-brand ring-1 ring-brand" : "border-border hover:border-brand/50"
                }`}
              >
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  {PROMO_META[k].label}
                </div>
                <div className="font-heading text-3xl font-bold mt-1">
                  {c.toLocaleString()}
                </div>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Search className="size-4 text-muted-foreground shrink-0" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search question stem…"
              className="border-0 focus-visible:ring-0 shadow-none px-0"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
            <Filter className="size-3.5 text-muted-foreground mr-1" />
            <FilterSelect
              label="Exam"
              value={exam}
              onChange={setExam}
              options={facets.data?.exams ?? []}
            />
            <FilterSelect
              label="Subject"
              value={subject}
              onChange={setSubject}
              options={facets.data?.subjects ?? []}
            />
            <FilterSelect
              label="Year"
              value={year != null ? String(year) : undefined}
              onChange={(v) => setYear(v ? Number(v) : undefined)}
              options={(facets.data?.years ?? []).map(String)}
            />
            <FilterSelect
              label="Review"
              value={reviewStatus}
              onChange={setReviewStatus}
              options={facets.data?.reviewStatuses ?? []}
            />
            {(exam || subject || year || reviewStatus || search) && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-[11px] text-muted-foreground underline ml-1"
              >
                Clear
              </button>
            )}
          </div>
        </Card>

        {/* Bulk action bar */}
        {promotionStatus === "pending" && items.length > 0 && (
          <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-sm">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="accent-brand"
              />
              <span>
                {selectedIds.size > 0
                  ? `${selectedIds.size} selected`
                  : "Select all pending on page"}
              </span>
            </label>
            <Button
              size="sm"
              disabled={selectedIds.size === 0 || bulk.isPending}
              onClick={() => bulk.mutate([...selectedIds])}
            >
              {bulk.isPending ? (
                <Loader2 className="size-3.5 mr-1.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5 mr-1.5" />
              )}
              Promote {selectedIds.size || ""} to PYQ Bank
            </Button>
          </div>
        )}

        {/* Results */}
        {list.isLoading || !list.data ? (
          <LoadingState label="Loading candidates…" />
        ) : items.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground">
            No PYQ candidates match your filters. Upload a document with type
            <code className="mx-1 px-1 bg-muted rounded">pyq_paper</code>
            on the ingestion pipeline to generate candidates.
          </Card>
        ) : (
          <Card className="divide-y">
            <div className="px-4 py-2 text-[11px] uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              <span>{total.toLocaleString()} candidates</span>
              <span>Showing {items.length}</span>
            </div>
            {items.map((c) => (
              <CandidateRow
                key={c.id}
                candidate={c}
                selected={selectedIds.has(c.id)}
                onToggle={() => toggleOne(c.id)}
                onOpen={() => setSelected(c)}
                onPromote={() =>
                  promote.mutate({ itemId: c.id, examId: undefined })
                }
                onSkip={() => skip.mutate(c.id)}
                onReopen={() => unskip.mutate(c.id)}
                busy={promote.isPending || skip.isPending || unskip.isPending}
              />
            ))}
          </Card>
        )}
      </div>

      {selected && (
        <CandidateInspector
          candidate={selected}
          exams={exams.data ?? []}
          onClose={() => setSelected(null)}
          onPromote={(examId) => {
            promote.mutate({ itemId: selected.id, examId });
            setSelected(null);
          }}
          onSkip={() => {
            skip.mutate(selected.id);
            setSelected(null);
          }}
        />
      )}
    </AppShell>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  options: string[];
}) {
  return (
    <label className="flex items-center gap-1 text-xs">
      <span className="text-muted-foreground">{label}:</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="text-xs bg-background border rounded px-2 py-1"
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o.replace(/_/g, " ")}
          </option>
        ))}
      </select>
    </label>
  );
}

function CandidateRow({
  candidate,
  selected,
  onToggle,
  onOpen,
  onPromote,
  onSkip,
  onReopen,
  busy,
}: {
  candidate: PyqCandidate;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onPromote: () => void;
  onSkip: () => void;
  onReopen: () => void;
  busy: boolean;
}) {
  const status = candidate.promotion_status ?? "pending";
  const meta = PROMO_META[status];
  const d = candidate.data as Record<string, unknown>;
  const qtype = typeof d?.question_type === "string" ? d.question_type : "mcq_single";
  const year =
    typeof d?.year === "number" ? d.year : candidate.document?.year ?? null;
  const marks = typeof d?.marks === "number" ? d.marks : null;
  const isPending = status === "pending";

  return (
    <div className="p-4 flex items-start gap-3 hover:bg-muted/30 transition">
      {isPending ? (
        <input
          type="checkbox"
          className="mt-1 accent-brand"
          checked={selected}
          onChange={onToggle}
        />
      ) : (
        <span className="w-4" />
      )}
      <button type="button" onClick={onOpen} className="flex-1 min-w-0 text-left">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className={`text-[10px] ${meta.tone}`}>{meta.label}</Badge>
          <Badge variant="outline" className="text-[10px] capitalize">
            {qtype.replace(/_/g, " ")}
          </Badge>
          {year && (
            <Badge variant="outline" className="text-[10px]">
              {year}
            </Badge>
          )}
          {marks != null && (
            <Badge variant="outline" className="text-[10px]">
              {marks} mark{marks === 1 ? "" : "s"}
            </Badge>
          )}
          {candidate.difficulty && (
            <Badge variant="outline" className="text-[10px] capitalize">
              {candidate.difficulty}
            </Badge>
          )}
          {candidate.confidence != null && (
            <span className="text-[10px] text-muted-foreground">
              conf {(candidate.confidence * 100).toFixed(0)}%
            </span>
          )}
        </div>
        <div className="text-sm mt-1.5 line-clamp-2">{candidate.body}</div>
        <div className="text-[11px] text-muted-foreground mt-1 truncate">
          {[
            candidate.document?.title,
            candidate.document?.exam,
            candidate.document?.subject,
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
      </button>
      <div className="flex flex-col gap-1.5 shrink-0">
        {isPending ? (
          <>
            <Button size="sm" onClick={onPromote} disabled={busy}>
              <Sparkles className="size-3.5 mr-1" />
              Promote
            </Button>
            <Button size="sm" variant="ghost" onClick={onSkip} disabled={busy}>
              <XCircle className="size-3.5 mr-1" />
              Skip
            </Button>
          </>
        ) : status === "promoted" ? (
          <Badge className="text-[10px] bg-success/10 text-success">
            <CheckCircle2 className="size-3 mr-1" />
            in PYQ Bank
          </Badge>
        ) : (
          <Button size="sm" variant="outline" onClick={onReopen} disabled={busy}>
            <RefreshCcw className="size-3.5 mr-1" />
            Reopen
          </Button>
        )}
      </div>
    </div>
  );
}

function CandidateInspector({
  candidate,
  exams,
  onClose,
  onPromote,
  onSkip,
}: {
  candidate: PyqCandidate;
  exams: Array<{ id: string; name: string; slug: string }>;
  onClose: () => void;
  onPromote: (examId?: string) => void;
  onSkip: () => void;
}) {
  const d = candidate.data as Record<string, any>;
  const [examId, setExamId] = useState<string | undefined>();
  const needsExam =
    candidate.promotion_status === "pending" &&
    !d?.exam_id;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-xl h-full bg-background border-l shadow-2xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b sticky top-0 bg-background z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Badge
              className={`text-[10px] ${
                PROMO_META[candidate.promotion_status ?? "pending"].tone
              }`}
            >
              {PROMO_META[candidate.promotion_status ?? "pending"].label}
            </Badge>
            <h2 className="font-heading text-xl font-bold mt-2">
              {candidate.title ?? "PYQ Candidate"}
            </h2>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
              {candidate.document?.title}
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <XCircle className="size-4" />
          </Button>
        </div>

        <div className="p-5 space-y-5 text-sm">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
              Stem
            </div>
            <div className="whitespace-pre-wrap">{candidate.body}</div>
          </div>

          {Array.isArray(d?.options) && d.options.length > 0 && (
            <div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                Options
              </div>
              <ul className="space-y-1">
                {d.options.map((o: any, i: number) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-mono text-xs">{o.key ?? String.fromCharCode(65 + i)}.</span>
                    <span>{o.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(d?.correct_answer) && d.correct_answer.length > 0 && (
            <MetaRow label="Official answer" value={d.correct_answer.join(", ")} />
          )}
          {Array.isArray(d?.alternative_answer) && d.alternative_answer.length > 0 && (
            <MetaRow
              label="Alternative answer"
              value={d.alternative_answer.join(", ")}
            />
          )}
          {d?.explanation && (
            <div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                Explanation
              </div>
              <div className="whitespace-pre-wrap text-sm">{d.explanation}</div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <MetaRow label="Question type" value={String(d?.question_type ?? "—")} />
            <MetaRow label="Difficulty" value={candidate.difficulty ?? "—"} />
            <MetaRow label="Marks" value={d?.marks != null ? String(d.marks) : "—"} />
            <MetaRow
              label="Negative"
              value={d?.negative_marks != null ? String(d.negative_marks) : "—"}
            />
            <MetaRow label="Year" value={d?.year != null ? String(d.year) : "—"} />
            <MetaRow label="Session" value={d?.session ?? "—"} />
            <MetaRow label="Shift" value={d?.shift ?? "—"} />
            <MetaRow label="Language" value={candidate.language} />
            <MetaRow label="Subject" value={d?.subject ?? "—"} />
            <MetaRow label="Chapter" value={d?.chapter ?? "—"} />
            <MetaRow label="Topic" value={d?.topic ?? "—"} />
            <MetaRow label="Concept" value={d?.concept ?? "—"} />
            <MetaRow label="Board" value={d?.board ?? "—"} />
            <MetaRow label="University" value={d?.university ?? "—"} />
            <MetaRow
              label="Source page"
              value={d?.source_page != null ? String(d.source_page) : "—"}
            />
            <MetaRow
              label="Confidence"
              value={
                candidate.confidence != null
                  ? `${(candidate.confidence * 100).toFixed(0)}%`
                  : "—"
              }
            />
          </div>

          {(d?.has_diagram || d?.has_table || d?.has_equation) && (
            <div className="flex flex-wrap gap-1.5">
              {d.has_diagram && (
                <Badge variant="outline" className="text-[10px]">
                  Contains diagram
                </Badge>
              )}
              {d.has_table && (
                <Badge variant="outline" className="text-[10px]">
                  Contains table
                </Badge>
              )}
              {d.has_equation && (
                <Badge variant="outline" className="text-[10px]">
                  Contains equation
                </Badge>
              )}
              {Array.isArray(d?.figure_refs) &&
                d.figure_refs.map((f: string, i: number) => (
                  <Badge key={i} variant="outline" className="text-[10px]">
                    ref: {f}
                  </Badge>
                ))}
            </div>
          )}

          {candidate.pyq_question_id && (
            <div className="rounded-lg border border-success/30 bg-success/5 p-3 text-xs flex items-center gap-2">
              <BookOpen className="size-3.5 text-success" />
              Linked PYQ:
              <code className="font-mono">{candidate.pyq_question_id}</code>
              <Link
                to="/pyqs"
                className="ml-auto inline-flex items-center gap-1 underline"
              >
                Open <ArrowUpRight className="size-3" />
              </Link>
            </div>
          )}

          {candidate.promotion_status === "pending" && (
            <div className="pt-3 border-t space-y-3">
              {needsExam && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
                    <AlertTriangle className="size-3 text-warning" />
                    Exam required for promotion
                  </div>
                  <select
                    value={examId ?? ""}
                    onChange={(e) => setExamId(e.target.value || undefined)}
                    className="w-full text-sm bg-background border rounded px-2 py-1.5"
                  >
                    <option value="">Select exam…</option>
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex gap-2">
                <Button
                  className="flex-1"
                  disabled={needsExam && !examId}
                  onClick={() => onPromote(examId)}
                >
                  <Sparkles className="size-3.5 mr-1.5" />
                  Promote to PYQ Bank
                </Button>
                <Button variant="outline" onClick={onSkip}>
                  <XCircle className="size-3.5 mr-1.5" />
                  Skip
                </Button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 break-words">{value}</div>
    </div>
  );
}
