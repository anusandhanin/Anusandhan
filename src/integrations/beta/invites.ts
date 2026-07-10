/**
 * Invite code utilities (P22.1).
 *
 * Human-readable but hard-to-guess codes. No secret material — codes are
 * intended to be shared, and every redemption is guarded by usage/expiry
 * checks in the server function that touches the database.
 */

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no O/0/I/1 confusion

export function generateInviteCode(length = 10): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export interface InviteValidationInput {
  code: string;
  uses: number;
  maxUses: number;
  expiresAt?: string | null;
  now?: Date;
}

export type InviteInvalidReason =
  | "not_found"
  | "exhausted"
  | "expired"
  | "invalid_format";

export function isCodeFormatValid(code: string): boolean {
  if (typeof code !== "string") return false;
  if (code.length < 6 || code.length > 24) return false;
  return /^[A-Z0-9-]+$/.test(code);
}

export function validateInvite(
  input: InviteValidationInput,
): { ok: true } | { ok: false; reason: InviteInvalidReason } {
  if (!isCodeFormatValid(input.code)) return { ok: false, reason: "invalid_format" };
  if (input.uses >= input.maxUses) return { ok: false, reason: "exhausted" };
  if (input.expiresAt) {
    const now = input.now ?? new Date();
    if (new Date(input.expiresAt).getTime() < now.getTime()) return { ok: false, reason: "expired" };
  }
  return { ok: true };
}
