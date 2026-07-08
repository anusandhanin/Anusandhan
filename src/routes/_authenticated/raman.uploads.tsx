import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import {
  UploadCloud, Search, FileText, Trash2, ArrowUpRight, MessageSquare, FileType2,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/raman/uploads")({
  head: () => ({ meta: [{ title: "Raman Uploads — Anusandhan" }] }),
  component: UploadsPage,
});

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

function UploadsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("recent");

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

  const deleteM = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("pdf_documents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["raman-uploads", user?.id] }); toast.success("Deleted"); },
    onError: (e: any) => toast.error(e.message ?? "Delete failed"),
  });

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

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center gap-2 mb-1">
          <UploadCloud className="size-4 text-primary" />
          <h2 className="text-lg font-semibold">Your uploads</h2>
        </div>
        <p className="text-sm text-muted-foreground">Every PDF Raman has seen. Open one to continue the chat — Raman resumes with the same context.</p>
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
          {filtered.map((d) => (
            <li key={d.id} className="group rounded-2xl border border-border/60 bg-card p-4 hover:border-primary/40 hover:shadow-md transition">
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
                  {d.extraction_status !== "ready" && d.extraction_status !== "complete" && (
                    <div className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">Status: {d.extraction_status}</div>
                  )}
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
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
                  <MessageSquare className="size-3.5" /> Continue chat
                </Link>
                <button
                  onClick={() => { if (confirm("Delete this upload?")) deleteM.mutate(d.id); }}
                  className="ml-auto p-1.5 rounded hover:bg-muted text-rose-500 opacity-0 group-hover:opacity-100 transition"
                  title="Delete"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
