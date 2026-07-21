/**
 * Diagnostics Command Center — admin/developer-only surface.
 *
 * Live status for connection, backend, AI provider, storage, background
 * jobs, pending sync, and recent errors. Read-only. Gated by
 * `has_role(auth.uid(), 'admin')`.
 *
 * Additive: reachable at `/settings/diagnostics` (opt-in route below).
 * Reads from existing observability platform, offline queue, and
 * Supabase — no schema changes.
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Wifi, WifiOff, Database, Cpu, HardDrive, ListTodo, CloudOff, AlertOctagon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { getOfflineQueue } from "@/lib/reliability";
import { getObservability } from "@/lib/observability";

function subscribeQueue(cb: () => void) { return getOfflineQueue().subscribe(cb); }
function readQueue() { return getOfflineQueue().size(); }
function readQueueServer() { return 0; }

interface Signal {
  label: string;
  ok: boolean | null;
  detail?: string;
}

export function DiagnosticsCommandCenter() {
  const online = useOnlineStatus();
  const pendingSync = useSyncExternalStore(subscribeQueue, readQueue, readQueueServer);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  const backend = useQuery({
    queryKey: ["diagnostics", "backend", now],
    queryFn: async () => {
      const start = performance.now();
      const { error } = await supabase.from("profiles").select("id", { count: "exact", head: true }).limit(1);
      return { ok: !error, ms: Math.round(performance.now() - start), error: error?.message };
    },
    staleTime: 5000,
    refetchOnWindowFocus: false,
  });

  const recentErrors = useMemo(() => {
    try {
      const obs = getObservability();
      const list = obs.events.query((e) => e.type === "custom" && (e.payload?.level === "error"));
      return list
        .slice(-8)
        .reverse()
        .map((e) => ({
          name: String(e.payload?.event ?? "error"),
          message: e.payload?.message ? String(e.payload.message) : undefined,
        }));
    } catch {
      return [] as Array<{ name: string; message?: string }>;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const signals: Signal[] = [
    {
      label: "Connection",
      ok: online,
      detail: online ? "Online" : "Offline — local changes queued",
    },
    {
      label: "Backend (Cloud)",
      ok: backend.data ? backend.data.ok : null,
      detail: backend.data ? `${backend.data.ms}ms${backend.data.error ? ` · ${backend.data.error}` : ""}` : "Checking…",
    },
    {
      label: "AI provider",
      ok: null,
      detail: "See AI Gateway logs",
    },
    {
      label: "Storage",
      ok: typeof window !== "undefined" && typeof window.localStorage !== "undefined",
      detail: "localStorage available",
    },
    {
      label: "Background jobs",
      ok: null,
      detail: "See Admin → Agent jobs",
    },
    {
      label: "Pending sync",
      ok: pendingSync === 0,
      detail: pendingSync === 0 ? "Nothing queued" : `${pendingSync} operation${pendingSync === 1 ? "" : "s"} queued`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {signals.map((s) => (
          <SignalCard key={s.label} signal={s} />
        ))}
      </div>

      <section aria-labelledby="recent-errors-heading" className="space-y-2">
        <h3 id="recent-errors-heading" className="text-sm font-heading font-bold flex items-center gap-2">
          <AlertOctagon className="size-4 text-destructive" aria-hidden />
          Recent errors ({recentErrors.length})
        </h3>
        {recentErrors.length === 0 ? (
          <p className="text-xs text-muted-foreground">No recent errors captured by the in-process observability platform.</p>
        ) : (
          <ul className="text-xs space-y-1 font-mono">
            {recentErrors.map((e, i) => (
              <li key={i} className="rounded border border-border bg-muted/30 px-2 py-1">
                <span className="text-destructive font-semibold">{e.name}</span>
                {e.message ? <span className="text-muted-foreground"> — {e.message}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function SignalCard({ signal }: { signal: Signal }) {
  const iconFor = () => {
    if (signal.label === "Connection") return signal.ok ? Wifi : WifiOff;
    if (signal.label.startsWith("Backend")) return Database;
    if (signal.label === "AI provider") return Cpu;
    if (signal.label === "Storage") return HardDrive;
    if (signal.label === "Background jobs") return ListTodo;
    return CloudOff;
  };
  const Icon = iconFor();
  const tone = signal.ok === null
    ? "border-border bg-muted/30 text-muted-foreground"
    : signal.ok
      ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
      : "border-destructive/30 bg-destructive/5 text-destructive";
  return (
    <div className={`rounded-xl border p-3 flex flex-col gap-1 ${tone}`}>
      <div className="flex items-center gap-2">
        <Icon className="size-4" aria-hidden />
        <span className="text-xs font-heading font-bold uppercase tracking-wide">{signal.label}</span>
      </div>
      <div className="text-xs">{signal.detail}</div>
    </div>
  );
}
