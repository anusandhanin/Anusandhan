/**
 * FloatingFocusButton — additive, zero-layout-impact toggle every learning
 * module can drop in without restructuring its page. Fixed to the top-right,
 * announces itself via `aria-pressed`, and records completed sessions to
 * Deep Focus Analytics when a `module` is supplied.
 */
import { useEffect, useRef } from "react";
import { useFocusMode, FocusModeButton } from "@/components/learning/focus-mode";
import {
  markHeartbeat, clearHeartbeat, reconcileHeartbeat,
  recordSession, type FocusModule,
} from "@/lib/focus-mode/deep-focus-analytics";
import { cn } from "@/lib/utils";

interface Props {
  module: FocusModule;
  className?: string;
  /** Optional target duration in minutes (used to flag "interrupted"). */
  targetMinutes?: number;
}

export function FloatingFocusButton({ module, className, targetMinutes }: Props) {
  const { active, toggle } = useFocusMode();
  const startedRef = useRef<string | null>(null);

  // Reconcile any dangling session from a previous unload.
  useEffect(() => { reconcileHeartbeat(); }, []);

  // Track session start / end and heartbeat while active.
  useEffect(() => {
    if (active) {
      const iso = new Date().toISOString();
      startedRef.current = iso;
      markHeartbeat(module, iso);
      const hb = window.setInterval(() => markHeartbeat(module, iso), 15_000);
      return () => window.clearInterval(hb);
    }
    if (startedRef.current) {
      const started = new Date(startedRef.current).getTime();
      const ended = Date.now();
      const duration_ms = Math.max(0, ended - started);
      const targetMs = (targetMinutes ?? 0) * 60_000;
      recordSession({
        module,
        started_at: startedRef.current,
        ended_at: new Date(ended).toISOString(),
        duration_ms,
        interrupted: targetMs > 0 && duration_ms < targetMs,
      });
      startedRef.current = null;
      clearHeartbeat();
    }
  }, [active, module, targetMinutes]);

  return (
    <div className={cn("fixed top-3 right-3 z-40 print:hidden", className)}>
      <FocusModeButton active={active} onToggle={toggle} />
    </div>
  );
}
