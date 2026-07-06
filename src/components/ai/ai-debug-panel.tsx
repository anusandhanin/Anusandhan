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

  const pr = (latest?.providerResponse ?? {}) as Record<string, unknown>;
  const isModelUnavailable = latest?.errorCode === "model_unavailable";
  const suggested = typeof pr.suggestedModel === "string" ? pr.suggestedModel : undefined;
  const available = Array.isArray(pr.availableModels) ? (pr.availableModels as string[]) : undefined;
  const endpoint = typeof pr.endpoint === "string" ? pr.endpoint : undefined;
  const rawBody = typeof pr.providerResponseRaw === "string"
    ? pr.providerResponseRaw
    : pr.providerResponse
      ? JSON.stringify(pr.providerResponse, null, 2)
      : undefined;
  const respHeaders = pr.responseHeaders ? JSON.stringify(pr.responseHeaders, null, 2) : undefined;
  const reqPayload = pr.requestBody ? JSON.stringify(pr.requestBody, null, 2) : undefined;

  return (
    <div className="fixed bottom-24 right-3 z-[70] w-[min(420px,calc(100vw-1.5rem))] print:hidden">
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
          <div className="max-h-[70vh] overflow-y-auto border-t border-border p-3 text-[11px]">
            {latest ? (
              <div className="space-y-1.5">
                <DebugLine label="Provider" value={latest.provider ?? "unknown"} />
                <DebugLine label="Model sent" value={latest.model ?? "unknown"} />
                {(() => {
                  const d = (latest.response as { debug?: Record<string, unknown> } | undefined)?.debug ?? {};
                  const trace = typeof d.traceId === "string" ? d.traceId : undefined;
                  const retries = typeof d.retryCount === "number" ? d.retryCount : undefined;
                  const fallbacks = typeof d.fallbackCount === "number" ? d.fallbackCount : undefined;
                  const chain = Array.isArray(d.fallbackChain) ? (d.fallbackChain as string[]).join(" → ") : undefined;
                  return (
                    <>
                      {trace && <DebugLine label="Trace ID" value={trace} />}
                      {retries !== undefined && <DebugLine label="Retries" value={String(retries)} />}
                      {fallbacks !== undefined && <DebugLine label="Fallbacks" value={String(fallbacks)} />}
                      {chain && <DebugLine label="Chain" value={chain} />}
                    </>
                  );
                })()}
                {endpoint && <DebugLine label="Endpoint" value={endpoint} />}
                <DebugLine label="Request started" value={latest.requestStarted} />
                <DebugLine label="Response received" value={latest.responseReceived ?? "pending"} />
                <DebugLine label="HTTP status" value={String(latest.httpStatus ?? "pending")} />
                <DebugLine label="Error code" value={latest.errorCode ?? "none"} />
                <DebugLine label="Error message" value={latest.errorMessage ?? "none"} />
                <DebugLine label="Failure type" value={latest.failureType ?? "none"} />


                {isModelUnavailable && (
                  <div className="mt-2 space-y-2 rounded-md border border-destructive/40 bg-destructive/5 p-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-destructive">
                      Model unavailable diagnostics
                    </div>
                    {suggested && <DebugLine label="Suggested" value={suggested} />}
                    {available && available.length > 0 && (
                      <div>
                        <div className="text-muted-foreground">Available models</div>
                        <ul className="mt-1 list-disc pl-4 font-mono">
                          {available.slice(0, 30).map((m) => <li key={m}>{m}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {rawBody && <DebugBlock label="Raw provider response" value={rawBody} />}
                {respHeaders && <DebugBlock label="Response headers" value={respHeaders} />}
                {reqPayload && <DebugBlock label="Request payload (redacted)" value={reqPayload} />}

                <div className="pt-2 text-[10px] text-muted-foreground">
                  Full request, response, provider response, and stack are also logged in the browser console.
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
    <div className="grid grid-cols-[110px_1fr] gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-all font-mono text-foreground" title={value}>{value}</span>
    </div>
  );
}

function DebugBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-2">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
      <pre className="max-h-56 overflow-auto rounded-md border border-border bg-muted/40 p-2 font-mono text-[10px] leading-snug text-foreground whitespace-pre-wrap break-all">
{value}
      </pre>
    </div>
  );
}