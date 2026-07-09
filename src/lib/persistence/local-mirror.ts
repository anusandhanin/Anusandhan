/**
 * Local Storage → Cloud KV mirror (P4c).
 *
 * Rather than edit every legacy store, we install a one-time proxy on
 * `window.localStorage.setItem` / `removeItem`. Any key that matches a
 * registered mirror prefix is written locally as usual AND mirrored into
 * the shared `user_kv_store` table under a stable namespace/key derived
 * from the localStorage key.
 *
 * DB-first / local-fallback semantics still apply: writes never fail —
 * mirroring is fire-and-forget through `kvSetAuto`/`kvDeleteAuto`.
 */
import { kvSetAuto, kvDeleteAuto } from "./cloud-kv";

type MirrorRule = {
  /** Prefix on the raw localStorage key. */
  prefix: string;
  /** Cloud KV namespace to store under. */
  namespace: string;
};

/**
 * Legacy → Cloud KV mapping.
 * Keep prefixes broad (`anusandhan.`) — auto-user mirror handles
 * userless stores; the KV key preserves the original localStorage key.
 */
const RULES: MirrorRule[] = [
  { prefix: "anusandhan.",                namespace: "legacy" },
  { prefix: "anu.",                       namespace: "legacy" },
  { prefix: "competitive.",               namespace: "competitive" },
  { prefix: "doubt-solver.",              namespace: "doubt-solver" },
  { prefix: "command-center.",            namespace: "command-center" },
  { prefix: "quiz-to-assets.",            namespace: "quiz-to-assets" },
  { prefix: "learning.timeline",          namespace: "learning-continuity" },
  { prefix: "learning.context",           namespace: "learning-continuity" },
  { prefix: "learning-engine.session",    namespace: "learning-engine" },
  { prefix: "mock-tests.",                namespace: "mock-tests" },
  { prefix: "study-hubs.",                namespace: "study-hubs" },
  { prefix: "explore.",                   namespace: "study-hub-content" },
  { prefix: "classroom.",                 namespace: "classroom" },
];

function match(key: string): MirrorRule | undefined {
  for (const r of RULES) if (key.startsWith(r.prefix)) return r;
  return undefined;
}

let installed = false;

/** Idempotent: installs the mirror once per browser session. */
export function installLocalStorageMirror(): void {
  if (installed) return;
  if (typeof window === "undefined" || !window.localStorage) return;
  installed = true;

  const ls = window.localStorage;
  const originalSet = ls.setItem.bind(ls);
  const originalRemove = ls.removeItem.bind(ls);

  ls.setItem = function (key: string, value: string): void {
    originalSet(key, value);
    const rule = match(key);
    if (!rule) return;
    let parsed: unknown = value;
    try { parsed = JSON.parse(value); } catch { /* keep as string */ }
    kvSetAuto(rule.namespace, key, parsed);
  };

  ls.removeItem = function (key: string): void {
    originalRemove(key);
    const rule = match(key);
    if (!rule) return;
    kvDeleteAuto(rule.namespace, key);
  };
}

export function isLocalStorageMirrorInstalled(): boolean {
  return installed;
}
