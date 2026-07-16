/**
 * Focus Preferences — per-module auto-entry preferences plus a small
 * bag of engine-wide toggles (auto-entry countdown, completion
 * summary, notification queueing, remember-layout, reading defaults).
 *
 * Storage is local-first for immediate correctness. When a Supabase
 * session is available, preferences also sync to `user_kv_store`
 * under the key `focus.prefs.v1` so they follow the learner across
 * devices. Sync is best-effort — a network / RLS failure never
 * blocks the UI.
 */

import type { FocusModule } from "./deep-focus-analytics";

const LS_KEY = "anusandhan.focus.prefs.v1";
const KV_KEY = "focus.prefs.v1";

export interface FocusPreferences {
  autoEnter: Partial<Record<FocusModule, boolean>>;
  autoEntryCountdown: boolean;        // "Starting Focus Mode in 3…2…1"
  rememberLayout: boolean;
  showCompletionSummary: boolean;
  showSessionGoals: boolean;
  queueNotifications: boolean;
  ambientSounds: boolean;             // future
  reading: {
    fontScale: number;                // 1 = base
    width: "narrow" | "comfortable" | "wide";
    lineHeight: number;
    theme: "paper" | "dark" | "sepia";
    ruler: boolean;
    hideImages: boolean;
    focusParagraph: boolean;
  };
}

const DEFAULTS: FocusPreferences = {
  autoEnter: {},
  autoEntryCountdown: true,
  rememberLayout: true,
  showCompletionSummary: true,
  showSessionGoals: true,
  queueNotifications: true,
  ambientSounds: false,
  reading: {
    fontScale: 1, width: "comfortable", lineHeight: 1.6,
    theme: "paper", ruler: false, hideImages: false, focusParagraph: false,
  },
};

function safeRead(): FocusPreferences {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<FocusPreferences>),
      reading: { ...DEFAULTS.reading, ...(JSON.parse(raw).reading ?? {}) } };
  } catch { return DEFAULTS; }
}

function safeWrite(next: FocusPreferences) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  try { window.dispatchEvent(new CustomEvent("anusandhan:focus-prefs", { detail: next })); } catch { /* ignore */ }
  void syncToCloud(next);
}

async function syncToCloud(next: FocusPreferences): Promise<void> {
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    await supabase.from("user_kv_store").upsert(
      { user_id: data.user.id, namespace: "focus", key: KV_KEY, value: JSON.parse(JSON.stringify(next)) },
      { onConflict: "user_id,namespace,key" },
    );
  } catch { /* offline / RLS — local wins */ }
}

/** Hydrate from Supabase on sign-in. Safe to call multiple times. */
export async function hydrateFocusPreferences(): Promise<FocusPreferences> {
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data: userRes } = await supabase.auth.getUser();
    if (!userRes.user) return safeRead();
    const { data } = await supabase.from("user_kv_store")
      .select("value").eq("user_id", userRes.user.id).eq("namespace", "focus").eq("key", KV_KEY).maybeSingle();
    if (data?.value) {
      const remote = data.value as unknown as Partial<FocusPreferences>;
      const merged = { ...DEFAULTS, ...remote, reading: { ...DEFAULTS.reading, ...(remote.reading ?? {}) } };
      if (typeof window !== "undefined") {
        try { window.localStorage.setItem(LS_KEY, JSON.stringify(merged)); } catch { /* ignore */ }
        try { window.dispatchEvent(new CustomEvent("anusandhan:focus-prefs", { detail: merged })); } catch { /* ignore */ }
      }
      return merged;
    }
  } catch { /* ignore */ }
  return safeRead();
}

/* --------------------------------- API --------------------------------- */

export const focusPreferences = {
  get(): FocusPreferences { return safeRead(); },

  set(patch: Partial<FocusPreferences>): FocusPreferences {
    const next = { ...safeRead(), ...patch,
      reading: { ...safeRead().reading, ...(patch.reading ?? {}) } };
    safeWrite(next);
    return next;
  },

  reset(): FocusPreferences { safeWrite(DEFAULTS); return DEFAULTS; },

  /** Per-module auto-enter helpers. */
  shouldAutoEnter(module: FocusModule): boolean {
    return !!safeRead().autoEnter[module];
  },
  setAutoEnter(module: FocusModule, enabled: boolean): void {
    const cur = safeRead();
    const autoEnter = { ...cur.autoEnter, [module]: enabled };
    safeWrite({ ...cur, autoEnter });
  },
};

export type { FocusPreferences as _FocusPreferences };
