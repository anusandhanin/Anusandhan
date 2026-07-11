/**
 * Referral code, invite URL, deep link and QR helpers (P23).
 * Pure functions — no DB, no network.
 */

import { generateInviteCode, isCodeFormatValid } from "@/integrations/beta/invites";

const CODE_LENGTH = 8;

/** Cryptographically random, human-friendly referral code. */
export function generateReferralCode(): string {
  return generateInviteCode(CODE_LENGTH);
}

export function isReferralCodeValid(code: string): boolean {
  return isCodeFormatValid(code);
}

export interface InviteUrlOptions {
  origin: string;
  code: string;
  channel?: string;
}

/** Public sign-up URL carrying the referral code. */
export function buildInviteUrl({ origin, code, channel }: InviteUrlOptions): string {
  const u = new URL("/auth", origin);
  u.searchParams.set("ref", code);
  if (channel) u.searchParams.set("via", channel);
  return u.toString();
}

/** Mobile-friendly deep link (falls back to invite URL). */
export function buildDeepLink({ origin, code }: InviteUrlOptions): string {
  return `${origin.replace(/\/$/, "")}/r/${encodeURIComponent(code)}`;
}

/**
 * Returns a QR image URL. We use an image endpoint rather than an inline
 * SVG generator so the referral module ships with zero new deps.
 */
export function buildQrImageUrl(url: string, size = 240): string {
  const enc = encodeURIComponent(url);
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${enc}`;
}

/** Extracts a referral code from a URL, if present. */
export function extractReferralCode(input: string | URL): string | null {
  try {
    const u = typeof input === "string" ? new URL(input) : input;
    const q = u.searchParams.get("ref");
    if (q && isCodeFormatValid(q)) return q;
    const m = u.pathname.match(/^\/r\/([A-Z0-9-]+)/i);
    if (m && isCodeFormatValid(m[1].toUpperCase())) return m[1].toUpperCase();
  } catch {
    /* not a URL */
  }
  return null;
}
