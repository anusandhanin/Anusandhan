/**
 * RecentActivity — max four compact rows. No timeline rail, no icons rail.
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MessageSquare, FileText, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { WidgetEmpty } from "./widget-frame";

type Row = {
  id: string; when: string; kind: "chat" | "upload" | "mastery";
  title: string; subtitle?: string; href?: string; search?: Record<string, string>;
};

function timeAgo(iso: string): string {
  const m = Math.round((Date.now() - +new Date(iso)) / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function RecentActivity() {
  const { user } = useAuth();
  const { si } = useRamanContext();

  const chats = useQuery({
    queryKey: ["recent-chats", user?.id], enabled: !!user, staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase.from("nova_sessions")
        .select("id, title, updated_at").order("updated_at", { ascending: false }).limit(4);
      return data ?? [];
    },
  });
  const uploads = useQuery({
    queryKey: ["recent-uploads", user?.id], enabled: !!user, staleTime: 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("pdf_documents")
        .select("id, title, file_name, subject, updated_at")
        .order("updated_at", { ascending: false }).limit(4);
      return data ?? [];
    },
  });

  const rows: Row[] = [];
  for (const c of chats.data ?? []) rows.push({
    id: `c-${c.id}`, when: c.updated_at, kind: "chat",
    title: c.title || "Untitled conversation", href: "/raman/tutor", search: { session: c.id },
  });
  for (const u of (uploads.data ?? []) as any[]) rows.push({
    id: `u-${u.id}`, when: u.updated_at, kind: "upload",
    title: u.title || u.file_name, subtitle: u.subject ?? undefined, href: "/raman/uploads",
  });
  const strong = si?.mastery?.recently_improved?.[0];
  if (strong) rows.push({
    id: `m-${strong.concept_id}`, when: new Date().toISOString(), kind: "mastery",
    title: `Mastery up: ${strong.title}`, subtitle: strong.subject ?? undefined,
  });

  rows.sort((a, b) => +new Date(b.when) - +new Date(a.when));
  const top = rows.slice(0, 4);

  if (chats.isLoading || uploads.isLoading) {
    return <div className="h-24 animate-pulse rounded bg-muted" />;
  }
  if (!top.length) {
    return <WidgetEmpty title="Nothing yet" body="Your recent chapters, chats and quizzes will appear here." />;
  }

  return (
    <ul className="divide-y divide-border/60">
      {top.map((r) => {
        const Icon = r.kind === "chat" ? MessageSquare : r.kind === "upload" ? FileText : TrendingUp;
        const body = (
          <div className="flex items-start gap-3 py-3">
            <Icon className="mt-0.5 size-4 text-muted-foreground shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium truncate">{r.title}</div>
              <div className="text-[11px] text-muted-foreground truncate">
                {r.subtitle ? `${r.subtitle} · ` : ""}{timeAgo(r.when)}
              </div>
            </div>
          </div>
        );
        return (
          <li key={r.id} className="first:[&>*]:pt-0 last:[&>*]:pb-0">
            {r.href
              ? <Link to={r.href} search={r.search as any} className="block rounded-lg -mx-2 px-2 hover:bg-muted/50 transition">{body}</Link>
              : <div className="px-2">{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}
