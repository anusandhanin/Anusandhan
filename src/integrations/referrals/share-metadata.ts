/**
 * Share metadata (P23.1).
 *
 * Tag outbound referral links with the share channel so analytics can
 * attribute conversions to the source (whatsapp, x, instagram, email, etc.).
 */

export type ShareChannel =
  | "whatsapp"
  | "telegram"
  | "x"
  | "instagram"
  | "linkedin"
  | "email"
  | "sms"
  | "copy"
  | "qr"
  | "other";

export const KNOWN_CHANNELS: ShareChannel[] = [
  "whatsapp",
  "telegram",
  "x",
  "instagram",
  "linkedin",
  "email",
  "sms",
  "copy",
  "qr",
  "other",
];

export function withChannel(url: string, channel: ShareChannel): string {
  const u = new URL(url, "https://placeholder.local");
  u.searchParams.set("utm_source", channel);
  u.searchParams.set("utm_medium", "referral");
  const rebuilt = u.pathname + u.search;
  return url.startsWith("http") ? u.toString() : rebuilt;
}

export function parseChannel(value: string | undefined | null): ShareChannel {
  if (!value) return "other";
  const v = value.toLowerCase();
  return (KNOWN_CHANNELS as string[]).includes(v) ? (v as ShareChannel) : "other";
}
