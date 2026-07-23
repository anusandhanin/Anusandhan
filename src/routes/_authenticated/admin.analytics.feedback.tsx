import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bug, Lightbulb, Sparkles, Star, MessageSquare, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/analytics/feedback")({
  head: () => ({
    meta: [
      { title: "Feedback Inbox · Admin · Anusandhan" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FeedbackInbox,
});

type Row = {
  id: string;
  user_id: string | null;
  kind: string;
  rating: number | null;
  subject: string | null;
  message: string;
  route: string | null;
  status: "open" | "triaged" | "resolved" | "closed";
  created_at: string;
};

const KIND_ICON: Record<string, any> = { bug: Bug, feature: Lightbulb, improvement: Sparkles, rating: Star, other: MessageSquare };
const STATUSES: Row["status"][] = ["open", "triaged", "resolved", "closed"];

function FeedbackInbox() {
  const { isAdmin, loading } = useAuth();
  const qc = useQueryClient();
  const [status, setStatus] = useState<Row["status"] | "all">("open");
  const [kind, setKind] = useState<string>("all");

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-feedback", status, kind],
    enabled: isAdmin,
    staleTime: 30_000,
    queryFn: async () => {
      let q = supabase
        .from("beta_feedback")
        .select("id,user_id,kind,rating,subject,message,route,status,created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (status !== "all") q = q.eq("status", status);
      if (kind !== "all") q = q.eq("kind", kind);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const update = useMutation({
    mutationFn: async ({ id, next }: { id: string; next: Row["status"] }) => {
      const { error } = await supabase.from("beta_feedback").update({ status: next }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Updated");
      qc.invalidateQueries({ queryKey: ["admin-feedback"] });
    },
    onError: (e: Error) => toast.error("Update failed", { description: e.message }),
  });

  if (loading) return null;
  if (!isAdmin) return <Navigate to="/dashboard" />;

  return (
    <>
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold">Feedback Inbox</h1>
          <p className="text-sm text-muted-foreground">Beta bug reports, feature requests, and ratings from students.</p>
        </header>

        <div className="flex flex-wrap gap-2">
          {(["all", ...STATUSES] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)}
              className={cn("rounded-full border px-3 py-1 text-xs font-medium capitalize transition",
                status === s ? "border-brand bg-brand text-brand-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
              {s}
            </button>
          ))}
          <div className="mx-2 h-6 w-px bg-border" />
          {["all", "bug", "feature", "improvement", "rating", "other"].map((k) => (
            <button key={k} onClick={() => setKind(k)}
              className={cn("rounded-full border px-3 py-1 text-xs font-medium capitalize transition",
                kind === k ? "border-brand bg-brand text-brand-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
              {k}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : data.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
            No feedback in this view.
          </div>
        ) : (
          <ul className="space-y-3">
            {data.map((row) => {
              const Icon = KIND_ICON[row.kind] ?? MessageSquare;
              return (
                <li key={row.id} className="rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="rounded-full bg-muted px-2 py-0.5 font-medium capitalize">{row.kind}</span>
                        {row.rating && <span>{row.rating}★</span>}
                        {row.route && <span className="truncate">from <code>{row.route}</code></span>}
                        <span>· {new Date(row.created_at).toLocaleString()}</span>
                      </div>
                      {row.subject && <p className="mt-1 font-medium">{row.subject}</p>}
                      <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{row.message}</p>
                    </div>
                    <div className="flex shrink-0 flex-col gap-1">
                      {STATUSES.filter((s) => s !== row.status).map((s) => (
                        <Button key={s} size="sm" variant="ghost" className="h-7 justify-start px-2 text-xs capitalize"
                          disabled={update.isPending}
                          onClick={() => update.mutate({ id: row.id, next: s })}>
                          → {s}
                        </Button>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
