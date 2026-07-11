/**
 * Referral attribution (P23.1).
 *
 * Client-safe primitives: cookie/localStorage encoding, visitor hashing.
 * Cookie signing lives server-side in attribution.functions.ts.
 */

export const ATTRIBUTION_COOKIE = "anu_ref_attr";
export const ATTRIBUTION_STORAGE_KEY = "anu:ref:attr";
export const DEFAULT_ATTRIBUTION_TTL_DAYS = 30;

export interface AttributionPayload {
  code: string;
  source?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  first_seen_at: string; // ISO
  expires_at: string; // ISO
}

export function encodeAttribution(payload: AttributionPayload): string {
  // Base64url for URL/cookie safety. Signature is added by server helpers.
  const json = JSON.stringify(payload);
  const b64 =
    typeof btoa !== "undefined"
      ? btoa(unescape(encodeURIComponent(json)))
      : Buffer.from(json, "utf8").toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeAttribution(encoded: string): AttributionPayload | null {
  try {
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json =
      typeof atob !== "undefined"
        ? decodeURIComponent(escape(atob(padded)))
        : Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json) as AttributionPayload;
    if (!parsed.code || !parsed.expires_at) return null;
    if (new Date(parsed.expires_at).getTime() < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * First-write-wins: only replace an existing attribution if it is
 * expired or references a different code that was set *after* the
 * current one (never overwrite the earliest attribution).
 */
export function shouldReplaceAttribution(
  existing: AttributionPayload | null,
  incoming: AttributionPayload,
): boolean {
  if (!existing) return true;
  if (new Date(existing.expires_at).getTime() < Date.now()) return true;
  return false; // preserve the earliest attribution
}

/**
 * Stable, non-PII visitor identifier from browser + first-touch salt.
 * Used server-side for de-duplication and fraud signals.
 */
export function buildVisitorSeed(
  userAgent: string | undefined,
  language: string | undefined,
  platform: string | undefined,
): string {
  return [userAgent ?? "", language ?? "", platform ?? ""].join("|");
}
