/**
 * RC8 — Gentle Guidance.
 *
 * A tiny copy library for nudges. Every nudge is a suggestion, never a
 * demand. Guilt words are banned. UI passes structured input, gets
 * calm copy back.
 */

export type NudgeKind =
  | "revision-hint"
  | "connect-mock"
  | "second-pass"
  | "return-tomorrow"
  | "streak-support";

export interface NudgeInput {
  kind: NudgeKind;
  concept?: string;
  chapter?: string;
  mockName?: string;
  reviewCount?: number;
  daysAway?: number;
}

const BANNED = /\b(lazy|failing|behind|must|should have|missed)\b/i;

function safe(s: string): string {
  return BANNED.test(s) ? "A gentle nudge — nothing urgent." : s;
}

export function nudgeCopy(input: NudgeInput): string {
  switch (input.kind) {
    case "revision-hint":
      return safe(`You've reviewed ${input.concept ?? "this concept"} ${input.reviewCount ?? 0} time${input.reviewCount === 1 ? "" : "s"}. One more pass will likely stabilise it.`);
    case "connect-mock":
      return safe(`${input.chapter ?? "This chapter"} connects to your upcoming mock${input.mockName ? ` (${input.mockName})` : ""}.`);
    case "second-pass":
      return safe("A short second pass often turns understanding into recall.");
    case "return-tomorrow":
      return safe("A short session tomorrow will keep this fresh.");
    case "streak-support":
      return safe(`${input.daysAway ?? 1} day away — pick up any time; your streak is safe today.`);
  }
}
