/**
 * Cloud KV — DB-first, local-fallback per-user key/value adapter (P4).
 *
 * Any client store can persist through this adapter instead of talking
 * to localStorage directly. Behavior:
 *   1. Reads/writes both DB (when the user is signed in) AND local.
 *   2. On read, prefers DB when available; falls back to local when
 *      offline/anonymous or the DB call fails.
 *   3. Writes local synchronously (fast UX) and fire-and-forget to DB.
 *
 * Additive: existing stores keep working unchanged until they opt in.
 */
import { supabase } from "@/integrations/supabase/client";

export type KVOptions = {
  userId: string;
  namespace: string;
  key: string;
};

function localKey(o: KVOptions): string {
  return `anusandhan.kv.${o.namespace}.${o.userId}.${o.key}`;
}

function readLocal<T>(o: KVOptions): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(localKey(o));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeLocal(o: KVOptions, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(localKey(o), JSON.stringify(value));
  } catch {
    /* quota — ignore */
  }
}

function clearLocal(o: KVOptions): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(localKey(o));
  } catch {
    /* ignore */
  }
}

async function currentAuthUserId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

/** Read a value: DB first (if signed-in owner), else local fallback. */
export async function kvGet<T = unknown>(o: KVOptions): Promise<T | null> {
  const authed = await currentAuthUserId();
  if (authed && authed === o.userId) {
    try {
      const { data, error } = await supabase
        .from("user_kv_store")
        .select("value")
        .eq("user_id", o.userId)
        .eq("namespace", o.namespace)
        .eq("key", o.key)
        .maybeSingle();
      if (!error && data) {
        // Keep local warm as an offline fallback.
        writeLocal(o, data.value);
        return data.value as T;
      }
    } catch {
      /* fall through to local */
    }
  }
  return readLocal<T>(o);
}

/** Write a value: local sync, DB best-effort. */
export function kvSet(o: KVOptions, value: unknown): void {
  writeLocal(o, value);
  void (async () => {
    const authed = await currentAuthUserId();
    if (!authed || authed !== o.userId) return;
    try {
      await supabase.from("user_kv_store").upsert(
        {
          user_id: o.userId,
          namespace: o.namespace,
          key: o.key,
          value: value as never,
        },
        { onConflict: "user_id,namespace,key" },
      );
    } catch {
      /* offline — local write already succeeded */
    }
  })();
}

/** Remove a value from DB + local. */
export function kvDelete(o: KVOptions): void {
  clearLocal(o);
  void (async () => {
    const authed = await currentAuthUserId();
    if (!authed || authed !== o.userId) return;
    try {
      await supabase
        .from("user_kv_store")
        .delete()
        .eq("user_id", o.userId)
        .eq("namespace", o.namespace)
        .eq("key", o.key);
    } catch {
      /* ignore */
    }
  })();
}

/** Debounced write for high-frequency updaters. */
const timers = new Map<string, ReturnType<typeof setTimeout>>();
export function kvSetDebounced(o: KVOptions, value: unknown, delayMs = 400): void {
  const k = localKey(o);
  const t = timers.get(k);
  if (t) clearTimeout(t);
  timers.set(
    k,
    setTimeout(() => {
      timers.delete(k);
      kvSet(o, value);
    }, delayMs),
  );
}

/**
 * Auto-user variants — resolve the current signed-in user asynchronously.
 * Anonymous users fall back to a local-only "anon" bucket. Useful for
 * legacy stores whose sync signatures do not thread a userId.
 */
export function kvGetAuto<T = unknown>(namespace: string, key: string): Promise<T | null> {
  return currentAuthUserId().then((uid) =>
    kvGet<T>({ userId: uid ?? "anon", namespace, key }),
  );
}

export function kvSetAuto(namespace: string, key: string, value: unknown): void {
  void currentAuthUserId().then((uid) =>
    kvSet({ userId: uid ?? "anon", namespace, key }, value),
  );
}

export function kvDeleteAuto(namespace: string, key: string): void {
  void currentAuthUserId().then((uid) =>
    kvDelete({ userId: uid ?? "anon", namespace, key }),
  );
}
