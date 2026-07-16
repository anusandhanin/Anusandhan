/**
 * Continue Learning CTA — one intelligent button.
 *
 * The learner should not have to decide between chat, chapter, revision
 * or quiz. Raman resolves the single best next action from context.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, MessageSquare, BookOpen, RefreshCw, HelpCircle, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { resolveNextAction } from "@/lib/raman-dashboard/continue";

const ICONS = {
  chat: MessageSquare,
  chapter: BookOpen,
  revision: RefreshCw,
  quiz: HelpCircle,
  upload: BookOpen,
  fresh: Sparkles,
} as const;

export function ContinueLearningCTA() {
  const { user } = useAuth();
  const ctx = useRamanContext();
  const q = useQuery({
    queryKey: ["raman-continue-cta-session", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nova_sessions")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const next = resolveNextAction(ctx, q.data ?? null);
  const Icon = ICONS[next.kind] ?? Sparkles;

  return (
    <Link
      to={next.href}
      search={next.search as any}
      className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 hover:border-primary/40 hover:shadow-sm transition motion-safe:active:scale-[0.99]"
      aria-label={`Continue learning: ${next.title}`}
    >
      <div className="size-10 rounded-xl bg-primary/10 grid place-items-center shrink-0">
        <Icon className="size-5 text-primary" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Continue learning</div>
        <div className="mt-0.5 font-semibold truncate">{next.title}</div>
        {next.subtitle && <div className="text-xs text-muted-foreground truncate">{next.subtitle}</div>}
      </div>
      <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
    </Link>
  );
}
