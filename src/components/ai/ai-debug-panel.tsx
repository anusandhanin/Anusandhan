import { useEffect, useState } from "react";
import { Bug, ChevronDown, ChevronUp } from "lucide-react";
import type { AIDebugEntry } from "@/lib/ai-debug";
import { AI_DEBUG_ENABLED } from "@/lib/ai-debug";

export function AIDebugPanel() {
  const [entries, setEntries] = useState<AIDebugEntry[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!AI_DEBUG_ENABLED || typeof window === "undefined") return;
    setEntries(window.__ANUSANDHAN_AI_DEBUG__ ?? []);
    const onDebug = () => setEntries([...(window.__ANUSANDHAN_AI_DEBUG__ ?? [])]);
    window.addEventListener("anusandhan:ai-debug", onDebug);
    return () => window.removeEventListener("anusandhan:ai-debug", onDebug);
  }, []);

  if (!AI_DEBUG_ENABLED) return null;
  const latest = entries[0];

  return (
    <div className="fixed bottom-24 right-3 z-[70] w-[min(360px,calc(100vw-1.5rem))] print:hidden">
      <div className="overflow-hidden rounded-2xl border border-border bg-card/95 shadow-2xl backdrop-blur-xl">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold"
        >
          <Bug className="size-4 text-brand" />
          <span className="flex-1">AI Debug</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
            {latest?.httpStatus ?? "idle"}
          </span>
          {open ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
        </button>
        {open && (
          <div className="border-t border-border p-3 text-[11px]">
            {latest ? (
              <div className="space-y-1.5">
                <DebugLine label="Provider" value={latest.provider ?? "unknown"} />
                <DebugLine label="Model" value={latest.model ?? "unknown"} />
                <DebugLine label="Request started" value={latest.requestStarted} />
                <DebugLine label="Response received" value={latest.responseReceived ?? "pending"} />
                <DebugLine label="HTTP status" value={String(latest.httpStatus ?? "pending")} />
                <DebugLine label="Error code" value={latest.errorCode ?? "none"} />
                <DebugLine label="Error message" value={latest.errorMessage ?? "none"} />
                <DebugLine label="Failure type" value={latest.failureType ?? "none"} />
                <div className="pt-2 text-[10px] text-muted-foreground">
                  Full request, response, provider response, and stack are logged in the browser console.
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground">No AI request logged yet.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function DebugLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[105px_1fr] gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate font-mono text-foreground" title={value}>{value}</span>
    </div>
  );
}