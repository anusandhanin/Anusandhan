import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

export function DevPanel({
  title,
  subtitle,
  children,
  actions,
  className,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("bg-zinc-950/80 border-zinc-800 text-zinc-100", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-4 py-3">
        <div>
          <div className="font-mono text-sm font-semibold tracking-tight">{title}</div>
          {subtitle ? <div className="text-xs text-zinc-500">{subtitle}</div> : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </Card>
  );
}

export function StatTile({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "default" | "good" | "warn" | "bad";
}) {
  const toneCls =
    tone === "good"
      ? "text-emerald-400"
      : tone === "warn"
      ? "text-amber-400"
      : tone === "bad"
      ? "text-rose-400"
      : "text-zinc-100";
  return (
    <div className="rounded border border-zinc-800 bg-zinc-900/60 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className={cn("font-mono text-lg leading-tight", toneCls)}>{value}</div>
      {hint ? <div className="text-[11px] text-zinc-500">{hint}</div> : null}
    </div>
  );
}

export function DevTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  activeKey,
}: {
  columns: Array<{ key: string; label: string; render: (row: T) => React.ReactNode; className?: string }>;
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  activeKey?: string;
}) {
  return (
    <div className="overflow-auto rounded border border-zinc-800">
      <table className="w-full text-xs">
        <thead className="bg-zinc-900/80 text-zinc-400">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={cn("px-3 py-2 text-left font-medium", c.className)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const key = rowKey(r);
            return (
              <tr
                key={key}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={cn(
                  "border-t border-zinc-800/70 hover:bg-zinc-900/60",
                  onRowClick && "cursor-pointer",
                  activeKey === key && "bg-zinc-800/60",
                )}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn("px-3 py-2 font-mono text-zinc-200", c.className)}>
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            );
          })}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-6 text-center text-zinc-500">
                no rows
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const tone =
    status === "running"
      ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
      : status === "completed" || status === "ok"
      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
      : status === "failed" || status === "dead-letter" || status === "degraded"
      ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
      : status === "retrying"
      ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
      : "bg-zinc-700/40 text-zinc-300 border-zinc-600";
  return (
    <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] uppercase tracking-wider", tone)}>
      {status}
    </span>
  );
}

export function DevBar({ value, max = 1, tone = "default" }: { value: number; max?: number; tone?: "default" | "good" | "warn" | "bad" }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const bar =
    tone === "good"
      ? "bg-emerald-500"
      : tone === "warn"
      ? "bg-amber-500"
      : tone === "bad"
      ? "bg-rose-500"
      : "bg-sky-500";
  return (
    <div className="h-1.5 w-full rounded bg-zinc-800">
      <div className={cn("h-full rounded", bar)} style={{ width: `${pct}%` }} />
    </div>
  );
}
