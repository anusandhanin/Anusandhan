/**
 * RC4 — Privacy & user control for Raman-everywhere.
 *
 * Simple localStorage-backed flags the UI can toggle so students always
 * know what Raman is remembering and can turn it off.
 */

import { useSyncExternalStore } from "react";

export type PrivacyFlags = {
  crossWorkspaceMemory: boolean;
  ambientNudges: boolean;
};

const KEY = "raman.everywhere.privacy.v1";
const DEFAULTS: PrivacyFlags = { crossWorkspaceMemory: true, ambientNudges: true };

function read(): PrivacyFlags {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<PrivacyFlags>) } : DEFAULTS;
  } catch { return DEFAULTS; }
}

let cache = read();
const listeners = new Set<() => void>();

export function getPrivacyFlags(): PrivacyFlags { return cache; }

export function setPrivacyFlag<K extends keyof PrivacyFlags>(key: K, value: PrivacyFlags[K]) {
  cache = { ...cache, [key]: value };
  try { window.localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* ignore */ }
  listeners.forEach((l) => { try { l(); } catch { /* ignore */ } });
}

export function subscribePrivacy(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function usePrivacyFlags(): PrivacyFlags {
  return useSyncExternalStore(subscribePrivacy, getPrivacyFlags, getPrivacyFlags);
}
