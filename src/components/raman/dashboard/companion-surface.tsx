/**
 * CompanionSurface — the single contextual companion.
 *
 * Merges Continue · Current exam · Suggested revision into one
 * flowing list of clickable rows. No nested cards, no per-row
 * borders — dividers and whitespace only.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Target, RefreshCw, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { resolveNextAction } from "@/lib/raman-dashboard/continue";

function timeAgo(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - +new Date(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

function daysSince(iso?: string | null): number | null {
  if (!iso) return null;
  return Math.floor((Date.now() - +new Date(iso)) / 86400000);
}

type Row = {
  key: string;
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  subtitle: string;
  href: string;
  search?: Record<string, string>;
  ariaLabel: string;
};

function CompanionRow({ row }: { row: Row }) {
  const Icon = row.icon;
  return (
    <Link
      to={row.href}
      search={row.search as any}
      className="group flex items-center gap-4 rounded-xl px-2 py-4 -mx-2 hover:bg-muted/50 transition"
      aria-label={row.ariaLabel}
    >
      <div className="size-10 rounded-xl bg-muted grid place-items-center shrink-0">
        <Icon className="size-5 text-foreground" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          {row.eyebrow}
        </div>
        <div className="mt-0.5 text-sm font-semibold truncate">{row.title}</div>
        <div className="text-xs text-muted-foreground truncate">{row.subtitle}</div>
      </div>
      <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
    </Link>
  );
}

export function CompanionSurface() {
  const { user } = useAuth();
  const ctx = useRamanContext();

  const q = useQuery({
    queryKey: ["companion-last-session", user?.id],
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

  const rows: Row[] = [];

  // Continue
  const next = resolveNextAction(ctx, q.data ?? null);
  const when = q.data?.updated_at ?? (ctx.chapter?.openedAt ? new Date(ctx.chapter.openedAt).toISOString() : null);
  rows.push({
    key: "continue",
    icon: BookOpen,
    eyebrow: "Continue",
    title: next.title,
    subtitle: when ? `Last studied ${timeAgo(when)}` : next.subtitle ?? "Pick up where you left off",
    href: next.href,
    search: next.search as any,
    ariaLabel: `Continue: ${next.title}`,
  });

  // Exam
  if (ctx.exam) {
    const readiness = Math.round(ctx.si?.performance?.exam_readiness ?? 0);
    const rec = ctx.si?.recommendations?.[0];
    rows.push({
      key: "exam",
      icon: Target,
      eyebrow: "Current exam",
      title: `${ctx.exam.short_name ?? ctx.exam.name} · ${readiness}% ready`,
      subtitle: rec?.title ?? "Attempt a mock to set a baseline",
      href: "/exam-hub",
      ariaLabel: "Open exam hub",
    });
  }

  // Suggested revision
  const overdue = ctx.si?.revision?.overdue?.[0];
  const weak = ctx.si?.mastery?.weak?.[0];
  const item = overdue ?? weak;
  if (item) {
    const days = daysSince(item.last_practiced_at);
    rows.push({
      key: "revision",
      icon: RefreshCw,
      eyebrow: "Suggested revision",
      title: `Revise ${item.title}`,
      subtitle: overdue && days
        ? `Not revised for ${days} day${days === 1 ? "" : "s"}`
        : "Accuracy could use a short pass",
      href: "/raman/tutor",
      ariaLabel: `Revise ${item.title}`,
    });
  }

  return (
    <div className="divide-y divide-border/60">
      {rows.map((r) => <CompanionRow key={r.key} row={r} />)}
    </div>
  );
}
