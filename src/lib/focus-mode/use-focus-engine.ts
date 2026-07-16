/**
 * useFocusEngine — thin orchestrator around the primitive
 * `useFocusMode`. Every learning module composes this hook to
 * declare its profile, opt into auto-entry, publish lifecycle
 * events, feed the notification queue, and persist a resume
 * snapshot. The existing primitive stays untouched.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusMode } from "@/components/learning/focus-mode";
import type { FocusModule } from "./deep-focus-analytics";
import { getFocusProfile, type FocusProfileId } from "./focus-profiles";
import { focusPreferences } from "./focus-preferences";
import { focusNotificationQueue, type QueuedNotification } from "./focus-notification-queue";
import { focusLifecycle } from "./focus-lifecycle";
import { focusResume, type FocusResumeSnapshot } from "./focus-resume";
import { focusShortcuts } from "./focus-shortcuts";

export interface UseFocusEngineOptions {
  module: FocusModule;
  profile?: FocusProfileId;
  /** Auto-enter on mount if the user opted in via preferences. */
  respectAutoEnter?: boolean;
  /** Force auto-entry (with the configured countdown), overriding prefs. */
  autoEnter?: boolean;
  /** Producer of the current resume cursor, called on heartbeat. */
  captureResume?: () => Omit<FocusResumeSnapshot, "version" | "captured_at" | "module" | "profileId">;
}

export interface UseFocusEngineResult {
  active: boolean;
  countdown: number | null;
  enter: () => void | Promise<void>;
  exit: () => void | Promise<void>;
  toggle: () => void;
  profileId: FocusProfileId;
  drained: QueuedNotification[];
  clearDrained: () => void;
}

export function useFocusEngine(opts: UseFocusEngineOptions): UseFocusEngineResult {
  const { module, profile = "generic", respectAutoEnter, autoEnter, captureResume } = opts;
  const primitive = useFocusMode();
  const [countdown, setCountdown] = useState<number | null>(null);
  const [drained, setDrained] = useState<QueuedNotification[]>([]);
  const startedRef = useRef<string | null>(null);
  const profileDef = getFocusProfile(profile);

  /* ------------------------------ auto entry ------------------------------ */
  useEffect(() => {
    const prefs = focusPreferences.get();
    const should = autoEnter || (respectAutoEnter && prefs.autoEnter[module]);
    if (!should || primitive.active) return;
    if (!prefs.autoEntryCountdown) { void primitive.enter(); return; }
    let n = 3; setCountdown(n);
    const id = window.setInterval(() => {
      n -= 1;
      if (n <= 0) { window.clearInterval(id); setCountdown(null); void primitive.enter(); }
      else setCountdown(n);
    }, 1000);
    return () => { window.clearInterval(id); setCountdown(null); };
  }, [module, autoEnter, respectAutoEnter, primitive]);

  /* ------------------------ lifecycle + notif queue ------------------------ */
  useEffect(() => {
    if (primitive.active) {
      const iso = new Date().toISOString();
      startedRef.current = iso;
      focusNotificationQueue.activate(profileDef.notificationPolicy);
      focusLifecycle.enter({ module, profileId: profile, started_at: iso });

      const onBlur = () => focusLifecycle.pause({ module, profileId: profile });
      const onFocus = () => focusLifecycle.resume({ module, profileId: profile });
      window.addEventListener("blur", onBlur);
      window.addEventListener("focus", onFocus);
      return () => {
        window.removeEventListener("blur", onBlur);
        window.removeEventListener("focus", onFocus);
      };
    }
    if (startedRef.current) {
      const started_at = startedRef.current;
      const ended_at = new Date().toISOString();
      const duration_ms = Math.max(0, new Date(ended_at).getTime() - new Date(started_at).getTime());
      const drainedNow = focusNotificationQueue.deactivate();
      setDrained(drainedNow);
      focusLifecycle.exit({ module, profileId: profile, started_at, ended_at, duration_ms });
      focusResume.clear();
      startedRef.current = null;
    }
  }, [primitive.active, module, profile, profileDef.notificationPolicy]);

  /* -------------------------- resume snapshot ---------------------------- */
  useEffect(() => {
    if (!primitive.active || !captureResume) return;
    const write = () => {
      try {
        const cur = captureResume();
        focusResume.save({ module, profileId: profile, ...cur });
      } catch { /* ignore */ }
    };
    write();
    const id = window.setInterval(write, 15_000);
    const onHide = () => { if (document.hidden) write(); };
    document.addEventListener("visibilitychange", onHide);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", onHide); };
  }, [primitive.active, captureResume, module, profile]);

  /* ------------------------ profile-scoped shortcuts ---------------------- */
  useEffect(() => {
    if (!primitive.active) return;
    const scope = profileDef.shortcutSet ?? "global";
    const handler = (e: KeyboardEvent) => { focusShortcuts.handleEvent(e, scope); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [primitive.active, profileDef.shortcutSet]);

  /* --------------------------- body profile attr -------------------------- */
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (primitive.active) document.body.dataset.focusProfile = profileDef.id;
    else delete document.body.dataset.focusProfile;
    return () => { if (typeof document !== "undefined") delete document.body.dataset.focusProfile; };
  }, [primitive.active, profileDef.id]);

  const enter  = useCallback(() => primitive.enter(),  [primitive]);
  const exit   = useCallback(() => primitive.exit(),   [primitive]);
  const toggle = useCallback(() => primitive.toggle(), [primitive]);
  const clearDrained = useCallback(() => setDrained([]), []);

  return { active: primitive.active, countdown, enter, exit, toggle, profileId: profileDef.id, drained, clearDrained };
}
