/**
 * ContinueCard — small "resume" card. Subject · chapter · last studied.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { resolveNextAction } from "@/lib/raman-dashboard/continue";

function timeAgo(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - +new Date(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24); return `${d}d ago`;
}

export function ContinueCard() {
  const { user } = useAuth();
  const ctx = useRamanContext();
  const q = useQuery({
    queryKey: ["continue-card-session", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("nova_sessions")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });
  const next = resolveNextAction(ctx, q.data ?? null);
  const subject = ctx.chapter?.stage ?? ctx.exam?.short_name ?? "Raman";
  const when = q.data?.updated_at ?? (ctx.chapter?.openedAt ? new Date(ctx.chapter.openedAt).toISOString() : null);

  return (
    <Link
      to={next.href}
      search={next.search as any}
      className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm hover:border-foreground/20 transition"
      aria-label={`Continue: ${next.title}`}
    >
      <div className="size-10 rounded-xl bg-muted grid place-items-center shrink-0">
        <BookOpen className="size-5 text-foreground" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {subject}
        </div>
        <div className="mt-0.5 text-sm font-semibold truncate">{next.title}</div>
        <div className="text-xs text-muted-foreground truncate">
          {when ? `Last studied ${timeAgo(when)}` : next.subtitle ?? "Pick up where you left off"}
        </div>
      </div>
      <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
    </Link>
  );
}
