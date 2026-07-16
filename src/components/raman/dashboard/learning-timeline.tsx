/**
 * Learning Timeline — one chronological feed instead of isolated widgets.
 *
 * Merges recent chats + recent uploads into a single "story of the learner"
 * feed. All reads are additive and error-tolerant so a widget failure
 * cannot take down the dashboard.
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MessageSquare, FileText, TrendingUp, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { WidgetEmpty } from "./widget-frame";

type Item = {
  id: string;
  when: string;
  kind: "chat" | "upload" | "mastery" | "insight";
  title: string;
  subtitle?: string;
  href?: string;
  search?: Record<string, string>;
};

export function LearningTimeline() {
  const { user } = useAuth();
  const { si } = useRamanContext();

  const chatsQ = useQuery({
    queryKey: ["timeline-chats", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nova_sessions")
        .select("id, title, updated_at, subject")
        .order("updated_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      return data ?? [];
    },
  });
  const uploadsQ = useQuery({
    queryKey: ["timeline-uploads", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pdf_documents")
        .select("id, title, file_name, subject, updated_at")
        .order("updated_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      return data ?? [];
    },
  });

  const items: Item[] = [];
  for (const c of chatsQ.data ?? []) {
    items.push({
      id: `chat-${c.id}`,
      when: c.updated_at,
      kind: "chat",
      title: c.title || "Untitled conversation",
      subtitle: c.subject ?? undefined,
      href: "/raman/tutor",
      search: { session: c.id },
    });
  }
  for (const u of (uploadsQ.data ?? []) as any[]) {
    items.push({
      id: `upload-${u.id}`,
      when: u.updated_at,
      kind: "upload",
      title: u.title || u.file_name,
      subtitle: u.subject ?? undefined,
      href: "/raman/uploads",
    });
  }
  const strong = si?.mastery?.recently_improved?.[0];
  if (strong) {
    items.push({
      id: `mastery-${strong.concept_id}`,
      when: new Date().toISOString(),
      kind: "mastery",
      title: `Mastery increased: ${strong.title}`,
      subtitle: strong.subject ?? undefined,
    });
  }

  items.sort((a, b) => +new Date(b.when) - +new Date(a.when));
  const grouped = groupByDay(items.slice(0, 12));

  if (chatsQ.isLoading || uploadsQ.isLoading) return <div className="h-32 animate-pulse rounded bg-muted" />;
  if (!items.length) {
    return <WidgetEmpty
      title="Your learning story starts here"
      body="Ask Raman a question or upload a PDF — your activity will appear as a timeline."
      cta={<Link to="/raman/tutor" className="inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1.5 text-xs font-semibold text-background">Ask Raman</Link>}
    />;
  }

  return (
    <div className="space-y-4">
      {grouped.map(([day, rows]) => (
        <div key={day}>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{day}</div>
          <ol className="relative space-y-2 border-l border-border/60 pl-4">
            {rows.map((it) => {
              const Icon = it.kind === "chat" ? MessageSquare
                : it.kind === "upload" ? FileText
                : it.kind === "mastery" ? TrendingUp : Sparkles;
              const time = new Date(it.when).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
              const body = (
                <div className="flex items-start gap-3">
                  <div className="-ml-[26px] mt-0.5 size-5 rounded-full bg-card border border-border grid place-items-center shrink-0">
                    <Icon className="size-3 text-primary" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-muted-foreground">{time}</div>
                    <div className="text-sm font-medium truncate">{it.title}</div>
                    {it.subtitle && <div className="text-[11px] text-muted-foreground truncate">{it.subtitle}</div>}
                  </div>
                </div>
              );
              return (
                <li key={it.id}>
                  {it.href ? (
                    <Link to={it.href} search={it.search as any} className="block rounded-lg -mx-1 px-1 py-1 hover:bg-muted/50 transition">
                      {body}
                    </Link>
                  ) : (
                    <div className="px-1 py-1">{body}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}

function groupByDay(items: Item[]): Array<[string, Item[]]> {
  const map = new Map<string, Item[]>();
  const today = new Date().toDateString();
  const yest = new Date(Date.now() - 86400000).toDateString();
  for (const it of items) {
    const d = new Date(it.when).toDateString();
    const label = d === today ? "Today" : d === yest ? "Yesterday" : new Date(it.when).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
    if (!map.has(label)) map.set(label, []);
    map.get(label)!.push(it);
  }
  return Array.from(map.entries());
}
