// Content Intelligence Pipeline — admin dashboard at /admin/pipeline.
//
// Upload → parse → extract → embed. All actions gated by has_role('admin')
// on the server; the beforeLoad redirect is UX only.

import { useState } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Upload,
  RefreshCcw,
  Trash2,
  Loader2,
  FileText,
  ListChecks,
  Cpu,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Send,
  XCircle,
  Archive,
  RotateCcw,
  ClipboardCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import {
  createContentDocument,
  deleteContentDocument,
  getPipelineStats,
  listContentDocuments,
  listContentSources,
  listIngestionJobs,
  retryIngestionJob,
  setDocumentReviewStatus,
} from "@/lib/content-pipeline.functions";


export const Route = createFileRoute("/_authenticated/admin/content/review")({
  head: () => ({
    meta: [
      { title: "Content Pipeline · Admin · Anusandhan" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PipelinePage,
  errorComponent: ({ error }) => (
    <AppShell>
      <p className="text-sm text-destructive">Pipeline error: {error.message}</p>
    </AppShell>
  ),
  notFoundComponent: () => (
    <AppShell>
      <p className="text-sm text-muted-foreground">Not found.</p>
    </AppShell>
  ),
});

const STATUS_TONE: Record<string, string> = {
  queued: "bg-muted text-muted-foreground",
  parsing: "bg-primary/10 text-primary",
  extracting: "bg-primary/10 text-primary",
  embedding: "bg-primary/10 text-primary",
  ready: "bg-success/10 text-success",
  failed: "bg-destructive/10 text-destructive",
  archived: "bg-muted text-muted-foreground",
  running: "bg-primary/10 text-primary",
  leased: "bg-primary/10 text-primary",
  succeeded: "bg-success/10 text-success",
};
const REVIEW_TONE: Record<string, string> = {
  pending_review: "bg-warning/10 text-warning",
  approved: "bg-primary/10 text-primary",
  published: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
  archived: "bg-muted text-muted-foreground",
};


function PipelinePage() {
  const qc = useQueryClient();
  const fetchStats = useServerFn(getPipelineStats);
  const fetchDocs = useServerFn(listContentDocuments);
  const fetchJobs = useServerFn(listIngestionJobs);
  const fetchSources = useServerFn(listContentSources);
  const createDoc = useServerFn(createContentDocument);
  const retryJob = useServerFn(retryIngestionJob);
  const deleteDoc = useServerFn(deleteContentDocument);
  const reviewDoc = useServerFn(setDocumentReviewStatus);


  const stats = useQuery({
    queryKey: ["pipeline-stats"],
    queryFn: () => fetchStats(),
    refetchInterval: 15_000,
  });
  const docs = useQuery({
    queryKey: ["pipeline-docs"],
    queryFn: () => fetchDocs(),
    refetchInterval: 15_000,
  });
  const jobs = useQuery({
    queryKey: ["pipeline-jobs"],
    queryFn: () => fetchJobs(),
    refetchInterval: 10_000,
  });
  const sources = useQuery({
    queryKey: ["pipeline-sources"],
    queryFn: () => fetchSources(),
    staleTime: 60_000,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["pipeline-stats"] });
    qc.invalidateQueries({ queryKey: ["pipeline-docs"] });
    qc.invalidateQueries({ queryKey: ["pipeline-jobs"] });
  };

  const retry = useMutation({
    mutationFn: (job_id: string) => retryJob({ data: { job_id } }),
    onSuccess: () => {
      toast.success("Job re-queued");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Retry failed"),
  });

  const del = useMutation({
    mutationFn: (id: string) => deleteDoc({ data: { id } }),
    onSuccess: () => {
      toast.success("Document removed");
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Delete failed"),
  });

  const review = useMutation({
    mutationFn: (v: { document_id: string; action: "approve" | "publish" | "reject" | "archive" | "reopen"; notes?: string | null }) =>
      reviewDoc({ data: v }),
    onSuccess: (res: any) => {
      toast.success(`Moved ${res.from} → ${res.to}`);
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Review action failed"),
  });


  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-bold">Content Intelligence Pipeline</h1>
        <p className="text-muted-foreground">
          Import official educational content → parse → structure → embed. Everything downstream
          (Raman, Notes, Quiz, PYQs) reads from here.
        </p>
      </header>

      <StatsRow stats={stats.data} loading={stats.isLoading} />

      <UploadCard
        sources={sources.data ?? []}
        onUpload={async (file, meta) => {
          const path = `${crypto.randomUUID()}/${file.name}`;
          const { error: upErr } = await supabase.storage
            .from("content-sources")
            .upload(path, file, { contentType: file.type || undefined, upsert: false });
          if (upErr) throw new Error(upErr.message);
          await createDoc({
            data: {
              title: meta.title || file.name,
              storage_path: path,
              mime_type: file.type || null,
              size_bytes: file.size,
              source_id: meta.source_id || null,
              exam: meta.exam || null,
              subject: meta.subject || null,
              chapter: meta.chapter || null,
              year: meta.year || null,
              language: meta.language || "en",
              document_type: meta.document_type || "syllabus",
            },
          });
          invalidate();
        }}
      />

      <DocumentsTable
        docs={docs.data ?? []}
        loading={docs.isLoading}
        onDelete={(id) => del.mutate(id)}
        deleting={del.isPending}
        onReview={(v) => review.mutate(v)}
        reviewing={review.isPending}
      />


      <JobsTable
        jobs={jobs.data ?? []}
        loading={jobs.isLoading}
        onRetry={(id) => retry.mutate(id)}
        retrying={retry.isPending}
      />
    </AppShell>
  );
}

function StatsRow({ stats, loading }: { stats: any; loading: boolean }) {
  const cells = [
    { label: "Documents", value: stats?.documents ?? 0, icon: FileText },
    { label: "Pending review", value: stats?.pending_review ?? 0, icon: ClipboardCheck },
    { label: "Published", value: stats?.published ?? 0, icon: ShieldCheck },
    { label: "Jobs pending", value: stats?.jobs_pending ?? 0, icon: Cpu },
    { label: "Jobs failed", value: stats?.jobs_failed ?? 0, icon: AlertTriangle },
    { label: "Extracted items", value: stats?.extracted_items ?? 0, icon: ListChecks },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6">
      {cells.map((c) => (

        <Card key={c.label} className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs">
            <c.icon className="size-3.5" /> {c.label}
          </div>
          <div className="mt-1 text-2xl font-semibold">
            {loading ? <Loader2 className="size-5 animate-spin" /> : c.value}
          </div>
        </Card>
      ))}
    </div>
  );
}

function UploadCard({
  sources,
  onUpload,
}: {
  sources: Array<{ id: string; name: string; slug: string }>;
  onUpload: (file: File, meta: any) => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [exam, setExam] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [year, setYear] = useState<string>("");
  const [docType, setDocType] = useState("syllabus");
  const [busy, setBusy] = useState(false);

  return (
    <Card className="p-5 mb-6">
      <h2 className="font-heading text-lg font-semibold mb-3">Upload official content</h2>
      <div className="grid md:grid-cols-3 gap-3">
        <div className="md:col-span-1">
          <label className="text-xs text-muted-foreground">File</label>
          <Input
            type="file"
            accept=".pdf,.docx,.doc,.ppt,.pptx,.txt,.html,.csv,.json,image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Title</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. NCERT Class 10 Science" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Source</label>
          <select
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          >
            <option value="">— Select source —</option>
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Exam</label>
          <Input value={exam} onChange={(e) => setExam(e.target.value)} placeholder="JEE Main" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Subject</label>
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Physics" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Chapter</label>
          <Input value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="Kinematics" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Year</label>
          <Input value={year} onChange={(e) => setYear(e.target.value)} type="number" placeholder="2024" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Type</label>
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          >
            {["syllabus", "textbook", "notification", "pattern", "pyq", "answer_key", "reference"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button
          disabled={!file || busy}
          onClick={async () => {
            if (!file) return;
            setBusy(true);
            try {
              await onUpload(file, {
                title,
                source_id: sourceId,
                exam,
                subject,
                chapter,
                year: year ? Number(year) : null,
                document_type: docType,
              });
              toast.success("Uploaded — parsing queued");
              setFile(null);
              setTitle("");
            } catch (e: any) {
              toast.error(e?.message ?? "Upload failed");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <Loader2 className="size-4 animate-spin mr-2" /> : <Upload className="size-4 mr-2" />}
          Upload & queue
        </Button>
      </div>
    </Card>
  );
}

function DocumentsTable({
  docs,
  loading,
  onDelete,
  deleting,
  onReview,
  reviewing,
}: {
  docs: any[];
  loading: boolean;
  onDelete: (id: string) => void;
  deleting: boolean;
  onReview: (v: {
    document_id: string;
    action: "approve" | "publish" | "reject" | "archive" | "reopen";
    notes?: string | null;
  }) => void;
  reviewing: boolean;
}) {
  return (
    <Card className="p-5 mb-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-heading text-lg font-semibold">Documents</h2>
        <span className="text-xs text-muted-foreground">{docs.length} total</span>
      </div>
      {loading ? (
        <Loader2 className="size-5 animate-spin" />
      ) : docs.length === 0 ? (
        <p className="text-sm text-muted-foreground">No documents yet. Upload one above.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground text-left">
              <tr>
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4">Exam / Subject</th>
                <th className="py-2 pr-4">Pipeline</th>
                <th className="py-2 pr-4">Review</th>
                <th className="py-2 pr-4">Updated</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id} className="border-t align-top">
                  <td className="py-2 pr-4">
                    <div className="font-medium">{d.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {d.mime_type ?? "—"} · {(d.size_bytes ?? 0).toLocaleString()} B
                    </div>
                  </td>
                  <td className="py-2 pr-4">
                    <div>{d.exam ?? "—"}</div>
                    <div className="text-xs text-muted-foreground">{d.subject ?? "—"}</div>
                  </td>
                  <td className="py-2 pr-4">
                    <Badge className={STATUS_TONE[d.status] ?? ""}>
                      {d.status === "ready" && <CheckCircle2 className="size-3 mr-1 inline" />}
                      {d.status}
                    </Badge>
                    <div className="text-xs text-muted-foreground mt-1">
                      {d.processing_stage ?? "—"}
                    </div>
                    {d.last_error ? (
                      <div
                        className="text-xs text-destructive truncate max-w-[240px]"
                        title={d.last_error}
                      >
                        {d.last_error}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-2 pr-4">
                    <Badge className={REVIEW_TONE[d.review_status] ?? ""}>
                      {d.review_status ?? "pending_review"}
                    </Badge>
                    <ReviewActions doc={d} onReview={onReview} disabled={reviewing} />
                  </td>
                  <td className="py-2 pr-4 text-xs text-muted-foreground">
                    {new Date(d.updated_at).toLocaleString()}
                  </td>
                  <td className="py-2 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={deleting}
                      onClick={() => onDelete(d.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </td>
                </tr>
              ))}

            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function JobsTable({
  jobs,
  loading,
  onRetry,
  retrying,
}: {
  jobs: any[];
  loading: boolean;
  onRetry: (id: string) => void;
  retrying: boolean;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-heading text-lg font-semibold">Ingestion jobs</h2>
        <span className="text-xs text-muted-foreground">
          Worker runs every minute · {jobs.length} shown
        </span>
      </div>
      {loading ? (
        <Loader2 className="size-5 animate-spin" />
      ) : jobs.length === 0 ? (
        <p className="text-sm text-muted-foreground">No jobs yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground text-left">
              <tr>
                <th className="py-2 pr-4">Stage</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Attempts</th>
                <th className="py-2 pr-4">Updated</th>
                <th className="py-2 pr-4">Error</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-t">
                  <td className="py-2 pr-4">{j.stage}</td>
                  <td className="py-2 pr-4">
                    <Badge className={STATUS_TONE[j.status] ?? ""}>{j.status}</Badge>
                  </td>
                  <td className="py-2 pr-4">
                    {j.attempts} / {j.max_attempts}
                  </td>
                  <td className="py-2 pr-4 text-xs text-muted-foreground">
                    {new Date(j.updated_at).toLocaleString()}
                  </td>
                  <td
                    className="py-2 pr-4 text-xs text-destructive max-w-[280px] truncate"
                    title={j.last_error ?? ""}
                  >
                    {j.last_error ?? "—"}
                  </td>
                  <td className="py-2 text-right">
                    {j.status === "failed" ? (
                      <Button size="sm" variant="ghost" disabled={retrying} onClick={() => onRetry(j.id)}>
                        <RefreshCcw className="size-4" />
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// Legal transitions mirror the server-side rules in setDocumentReviewStatus.
// Publish also requires status === "ready" (pipeline finished).
type ReviewAction = "approve" | "publish" | "reject" | "archive" | "reopen";
const ACTIONS_BY_STATUS: Record<string, ReviewAction[]> = {
  pending_review: ["approve", "publish", "reject"],
  approved: ["publish", "reject", "archive"],
  published: ["archive", "reject"],
  rejected: ["reopen"],
  archived: ["reopen"],
};
const ACTION_META: Record<ReviewAction, { label: string; icon: any; variant: "default" | "outline" | "ghost" | "destructive" }> = {
  approve: { label: "Approve", icon: ShieldCheck, variant: "outline" },
  publish: { label: "Publish", icon: Send, variant: "default" },
  reject: { label: "Reject", icon: XCircle, variant: "ghost" },
  archive: { label: "Archive", icon: Archive, variant: "ghost" },
  reopen: { label: "Reopen", icon: RotateCcw, variant: "outline" },
};

function ReviewActions({
  doc,
  onReview,
  disabled,
}: {
  doc: any;
  onReview: (v: { document_id: string; action: ReviewAction; notes?: string | null }) => void;
  disabled: boolean;
}) {
  const status = (doc.review_status ?? "pending_review") as string;
  const actions = ACTIONS_BY_STATUS[status] ?? [];
  if (actions.length === 0) return null;
  const notReady = doc.status !== "ready";
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {actions.map((a) => {
        const meta = ACTION_META[a];
        const publishBlocked = a === "publish" && notReady;
        return (
          <Button
            key={a}
            size="sm"
            variant={meta.variant}
            disabled={disabled || publishBlocked}
            title={publishBlocked ? "Pipeline must finish (status=ready) to publish." : meta.label}
            onClick={() => {
              if (a === "reject" || a === "archive") {
                const notes = window.prompt(`Optional note for ${a}:`, "") ?? undefined;
                onReview({ document_id: doc.id, action: a, notes });
              } else {
                onReview({ document_id: doc.id, action: a });
              }
            }}
          >
            <meta.icon className="size-3.5 mr-1" />
            {meta.label}
          </Button>
        );
      })}
    </div>
  );
}
