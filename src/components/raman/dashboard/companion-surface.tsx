/**
 * CompanionSurface — the single contextual companion, on the warm canvas.
 * Merges Continue · Current exam · Revision into one flowing list.
 * No borders, no per-row cards — whitespace and typography carry it.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Caption } from "@/components/canvas";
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
  eyebrow: string;
  title: string;
  subtitle: string;
  href: string;
  search?: Record<string, string>;
  ariaLabel: string;
};

function CompanionRow({ row }: { row: Row }) {
  return (
    <Link
      to={row.href}
      search={row.search as any}
      className="group flex items-center gap-4 py-4 transition"
      aria-label={row.ariaLabel}
    >
      <div className="min-w-0 flex-1">
        <Caption className="uppercase tracking-[0.14em] font-semibold">{row.eyebrow}</Caption>
        <div className="mt-1 text-[15px] font-semibold text-canvas-ink truncate group-hover:underline underline-offset-4 decoration-canvas-ink/30">
          {row.title}
        </div>
        <Caption className="block truncate">{row.subtitle}</Caption>
      </div>
      <ArrowRight className="size-4 text-canvas-ink/50 shrink-0 transition group-hover:translate-x-0.5 group-hover:text-canvas-ink" />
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

  const next = resolveNextAction(ctx, q.data ?? null);
  const when = q.data?.updated_at ?? (ctx.chapter?.openedAt ? new Date(ctx.chapter.openedAt).toISOString() : null);
  rows.push({
    key: "continue",
    eyebrow: "Continue",
    title: next.title,
    subtitle: when ? `Last studied ${timeAgo(when)}` : next.subtitle ?? "Pick up where you left off",
    href: next.href,
    search: next.search as any,
    ariaLabel: `Continue: ${next.title}`,
  });

  if (ctx.exam) {
    const readiness = Math.round(ctx.si?.performance?.exam_readiness ?? 0);
    const rec = ctx.si?.recommendations?.[0];
    rows.push({
      key: "exam",
      eyebrow: "Current exam",
      title: `${ctx.exam.short_name ?? ctx.exam.name} · ${readiness}% ready`,
      subtitle: rec?.title ?? "Attempt a mock to set a baseline",
      href: "/exam-hub",
      ariaLabel: "Open exam hub",
    });
  }

  const overdue = ctx.si?.revision?.overdue?.[0];
  const weak = ctx.si?.mastery?.weak?.[0];
  const item = overdue ?? weak;
  if (item) {
    const days = daysSince(item.last_practiced_at);
    rows.push({
      key: "revision",
      eyebrow: "Revision",
      title: `Revise ${item.title}`,
      subtitle: overdue && days
        ? `Not revised for ${days} day${days === 1 ? "" : "s"}`
        : "A short pass will help",
      href: "/raman/tutor",
      ariaLabel: `Revise ${item.title}`,
    });
  }

  return (
    <div className="divide-y divide-canvas-hairline">
      {rows.map((r) => <CompanionRow key={r.key} row={r} />)}
    </div>
  );
}
