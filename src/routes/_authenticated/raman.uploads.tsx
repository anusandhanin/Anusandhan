import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { processDocument, getDocumentKnowledge } from "@/lib/raman-doc-agent.functions";
import {
  UploadCloud, Search, FileText, Trash2, ArrowUpRight, MessageSquare, FileType2,
  Loader2, CheckCircle2, AlertTriangle, XCircle, RefreshCw, Sparkles, X, BookOpen,
  BarChart3, Layers, HelpCircle,
} from "lucide-react";
import { PageCanvas, PageHero } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/raman/uploads")({
  head: () => ({ meta: [{ title: "Raman Uploads — Anusandhan" }] }),
  component: UploadsPage,
});

type Knowledge = {
  document_id: string;
  status: "pending" | "processing" | "ready" | "low_confidence" | "failed";
  processing_stage: string | null;
  stage_progress: number | null;
  stage_message: string | null;
  overall_confidence: number | null;
  error: string | null;
  processed_at: string | null;
};

type Doc = {
  id: string;
  file_name: string;
  title: string | null;
  subject: string | null;
  page_count: number | null;
  file_size: number | null;
  extraction_status: string;
  created_at: string;
  chunk_count: number;
};

type Sort = "recent" | "name" | "type";

function fmtSize(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const STAGE_LABEL: Record<string, string> = {
  queued: "Queued",
  reading_document: "Reading",
  extracting_text: "Extracting",
  understanding_content: "Understanding",
  building_knowledge: "Building knowledge",
  generating_chunks: "Generating chunks",
  creating_search_index: "Indexing",
  final_validation: "Validating",
  ready: "Ready",
  needs_review: "Needs review",
  failed: "Failed",
};

function StatusBadge({ k }: { k: Knowledge | undefined }) {
  if (!k || k.status === "pending" || k.status === "processing") {
    const label = k?.stage_message || STAGE_LABEL[k?.processing_stage ?? "queued"] || "Queued";
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[11px] font-medium">
        <Loader2 className="size-3 animate-spin" /> {label}
      </span>
    );
  }
  if (k.status === "ready") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 text-[11px] font-medium">
        <CheckCircle2 className="size-3" /> Ready
      </span>
    );
  }
  if (k.status === "low_confidence") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-[11px] font-medium">
        <AlertTriangle className="size-3" /> Needs review
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 px-2 py-0.5 text-[11px] font-medium">
      <XCircle className="size-3" /> Failed
    </span>
  );
}

function UploadsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [openId, setOpenId] = useState<string | null>(null);
  const reprocessFn = useServerFn(processDocument);

  const docsQ = useQuery({
    queryKey: ["raman-uploads", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pdf_documents")
        .select("id, file_name, title, subject, page_count, file_size, extraction_status, created_at, chunk_count")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Doc[];
    },
  });

  const knowledgeQ = useQuery({
    queryKey: ["raman-knowledge", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("document_knowledge")
        .select("document_id, status, processing_stage, stage_progress, stage_message, overall_confidence, error, processed_at")
        .eq("agent_version", "raman-doc-reader/v2");
      if (error) throw error;
      return (data ?? []) as Knowledge[];
    },
  });

  // Realtime: refresh knowledge rows on any change.
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`raman-uploads-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "document_knowledge", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["raman-knowledge", user.id] }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pdf_documents", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["raman-uploads", user.id] }),
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, qc]);

  // Toast when a doc transitions to ready / low confidence / failed.
  const [seenStatus] = useState<Map<string, string>>(() => new Map());
  useEffect(() => {
    for (const k of knowledgeQ.data ?? []) {
      const prev = seenStatus.get(k.document_id);
      if (prev && prev !== k.status) {
        if (k.status === "ready") toast.success("Document understood successfully.");
        else if (k.status === "low_confidence") toast.warning("Document processed with low confidence.");
        else if (k.status === "failed") toast.error("Document processing failed.");
      }
      seenStatus.set(k.document_id, k.status);
    }
  }, [knowledgeQ.data, seenStatus]);

  const knowledgeByDoc = useMemo(() => {
    const map = new Map<string, Knowledge>();
    for (const k of knowledgeQ.data ?? []) map.set(k.document_id, k);
    return map;
  }, [knowledgeQ.data]);

  const deleteM = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("pdf_documents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["raman-uploads", user?.id] }); toast.success("Deleted"); },
    onError: (e: any) => toast.error(e.message ?? "Delete failed"),
  });

  const reprocess = async (documentId: string) => {
    try {
      toast.info("Reprocessing document…");
      await reprocessFn({ data: { documentId, force: true } });
    } catch (e: any) {
      toast.error(e.message ?? "Reprocess failed");
    }
  };

  const filtered = useMemo(() => {
    const all = docsQ.data ?? [];
    const ql = q.trim().toLowerCase();
    const list = ql
      ? all.filter((d) => (d.title ?? d.file_name).toLowerCase().includes(ql) || (d.subject ?? "").toLowerCase().includes(ql))
      : all;
    const sorted = [...list].sort((a, b) => {
      if (sort === "name") return (a.title ?? a.file_name).localeCompare(b.title ?? b.file_name);
      if (sort === "type") return (a.subject ?? "").localeCompare(b.subject ?? "");
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    return sorted;
  }, [docsQ.data, q, sort]);

  const openDoc = filtered.find((d) => d.id === openId) ?? null;
  const openKnow = openId ? knowledgeByDoc.get(openId) : undefined;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center gap-2 mb-1">
          <UploadCloud className="size-4 text-primary" />
          <h2 className="text-lg font-semibold">Your uploads</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Raman reads every upload once — extracting structure, concepts, and questions. Cards update live as processing completes.
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or subject…"
            className="w-full rounded-xl border border-border bg-background pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
          className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
        >
          <option value="recent">Sort: Recent</option>
          <option value="name">Sort: Name</option>
          <option value="type">Sort: Subject</option>
        </select>
      </div>

      {docsQ.isLoading ? (
        <div className="text-sm text-muted-foreground">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 p-8 text-center">
          <p className="text-sm text-muted-foreground mb-3">
            {q ? "No uploads match." : "No uploads yet. Upload a PDF from the Tutor to get started."}
          </p>
          <Link to="/raman/tutor" className="text-sm text-primary hover:underline">Open Tutor →</Link>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => {
            const k = knowledgeByDoc.get(d.id);
            const isProcessing = !k || k.status === "pending" || k.status === "processing";
            const progress = Math.round((k?.stage_progress ?? 0) * 100);
            const conf = k?.overall_confidence != null ? Math.round(k.overall_confidence * 100) : null;
            return (
              <li
                key={d.id}
                className="group rounded-2xl border border-border/60 bg-card p-4 hover:border-primary/40 hover:shadow-md transition cursor-pointer"
                onClick={() => setOpenId(d.id)}
              >
                <div className="flex items-start gap-3">
                  <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <FileText className="size-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate" title={d.title ?? d.file_name}>
                      {d.title ?? d.file_name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground flex-wrap">
                      {d.subject && <span className="inline-flex items-center gap-1"><FileType2 className="size-3" /> {d.subject}</span>}
                      {d.page_count != null && <span>{d.page_count}p</span>}
                      <span>{fmtSize(d.file_size)}</span>
                      <span>{new Date(d.created_at).toLocaleDateString()}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2 flex-wrap">
                      <StatusBadge k={k} />
                      {conf != null && !isProcessing && (
                        <span className="text-[11px] text-muted-foreground">
                          <Sparkles className="inline size-3 mr-0.5" /> {conf}% confidence
                        </span>
                      )}
                    </div>
                    {isProcessing && (
                      <div className="mt-2 h-1 rounded-full bg-muted overflow-hidden">
                        <div className="h-full bg-primary transition-all" style={{ width: `${Math.max(5, progress)}%` }} />
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <Link
                    to="/ai/pdf"
                    search={{ doc: d.id } as any}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary/10 text-primary px-2.5 py-1.5 text-xs font-medium hover:bg-primary/15"
                  >
                    <ArrowUpRight className="size-3.5" /> Open
                  </Link>
                  <Link
                    to="/raman/tutor"
                    search={{ pdf: d.id } as any}
                    className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1.5 text-xs font-medium hover:bg-muted/70"
                  >
                    <MessageSquare className="size-3.5" /> Chat
                  </Link>
                  {(k?.status === "failed" || k?.status === "low_confidence" || k?.status === "ready") && (
                    <button
                      onClick={() => reprocess(d.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1.5 text-xs font-medium hover:bg-muted/70"
                      title="Reprocess"
                    >
                      <RefreshCw className="size-3.5" /> Reprocess
                    </button>
                  )}
                  <button
                    onClick={() => { if (confirm("Delete this upload?")) deleteM.mutate(d.id); }}
                    className="ml-auto p-1.5 rounded hover:bg-muted text-rose-500 opacity-0 group-hover:opacity-100 transition"
                    title="Delete"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {openDoc && (
        <DocumentDrawer
          doc={openDoc}
          knowledge={openKnow}
          onClose={() => setOpenId(null)}
          onReprocess={() => reprocess(openDoc.id)}
        />
      )}
    </div>
  );
}

function DocumentDrawer({
  doc, knowledge, onClose, onReprocess,
}: {
  doc: Doc; knowledge: Knowledge | undefined; onClose: () => void; onReprocess: () => void;
}) {
  const detailFn = useServerFn(getDocumentKnowledge);
  const detailQ = useQuery({
    queryKey: ["raman-knowledge-detail", doc.id],
    queryFn: () => detailFn({ data: { documentId: doc.id } }),
  });
  const canonical = (detailQ.data as any)?.canonical ?? {};
  const meta = canonical.metadata ?? {};
  const structure = canonical.documentHierarchy ?? {};
  const confidence = canonical.confidence ?? {};
  const chapters = (canonical.chapters as unknown[]) ?? [];
  const concepts = (canonical.concepts as unknown[]) ?? [];
  const questions = (canonical.questions as unknown[]) ?? [];
  const chunkPlan = (canonical.chunkPlan as unknown[]) ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        className="w-full max-w-md h-full bg-background border-l border-border overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-background border-b border-border p-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{doc.title ?? doc.file_name}</div>
            <div className="mt-1"><StatusBadge k={knowledge} /></div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-muted"><X className="size-4" /></button>
        </div>

        <div className="p-4 space-y-5">
          <Section icon={<BookOpen className="size-4" />} title="Overview">
            <Row label="Subject" value={String(meta.subject ?? doc.subject ?? "—")} />
            <Row label="Type" value={String(meta.documentType ?? "—")} />
            <Row label="Language" value={String(meta.language ?? "—")} />
            <Row label="Reading level" value={String(meta.readingLevel ?? "—")} />
            <Row label="Exam" value={Array.isArray(meta.exams) ? (meta.exams as string[]).join(", ") : "—"} />
            <Row label="Study time" value={meta.estimatedStudyTime ? `${meta.estimatedStudyTime} min` : "—"} />
            <Row label="Pages" value={String(doc.page_count ?? "—")} />
          </Section>

          <Section icon={<Layers className="size-4" />} title="Structure">
            <Row label="Chapters" value={String(chapters.length || structure.chapters || "—")} />
            <Row label="Sections" value={String((structure as any).sections ?? "—")} />
            <Row label="Topics" value={String((structure as any).topics ?? "—")} />
          </Section>

          <Section icon={<BarChart3 className="size-4" />} title="Quality">
            <Row label="Overall" value={pct(knowledge?.overall_confidence ?? null)} />
            <Row label="OCR" value={pct((confidence as any).ocr)} />
            <Row label="Metadata" value={pct((confidence as any).metadata)} />
            <Row label="Concepts" value={pct((confidence as any).concepts)} />
          </Section>

          <Section icon={<HelpCircle className="size-4" />} title="Statistics">
            <Row label="Concepts" value={String(concepts.length || "—")} />
            <Row label="Questions" value={String(questions.length || "—")} />
            <Row label="Search chunks" value={String(chunkPlan.length || "—")} />
          </Section>

          {knowledge?.error && (
            <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 p-3 text-xs text-rose-700 dark:text-rose-300">
              {knowledge.error}
            </div>
          )}

          <div className="flex gap-2 pt-2 border-t border-border">
            <button
              onClick={onReprocess}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-3 py-2 text-xs font-medium hover:bg-primary/90"
            >
              <RefreshCw className="size-3.5" /> Reprocess
            </button>
            <Link
              to="/ai/pdf"
              search={{ doc: doc.id } as any}
              className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-3 py-2 text-xs font-medium hover:bg-muted/70"
            >
              <ArrowUpRight className="size-3.5" /> Open
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {icon} {title}
      </div>
      <div className="rounded-xl border border-border/60 bg-card p-3 space-y-1.5">{children}</div>
    </div>
  );
}
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right truncate max-w-[60%]" title={value}>{value}</span>
    </div>
  );
}
function pct(v: unknown): string {
  if (typeof v !== "number") return "—";
  return `${Math.round(v * 100)}%`;
}
