import { describe, expect, test } from "bun:test";
import {
  encodeAttribution,
  decodeAttribution,
  shouldReplaceAttribution,
} from "@/integrations/referrals/attribution";
import {
  detectCelebrations,
  dedupeByDay,
} from "@/integrations/referrals/celebration-engine";
import {
  deriveCommunities,
  slugify,
} from "@/integrations/referrals/community-engine";
import {
  withChannel,
  parseChannel,
} from "@/integrations/referrals/share-metadata";

describe("attribution encoding", () => {
  test("round-trip preserves fields", () => {
    const now = new Date();
    const payload = {
      code: "ABC123",
      source: "landing",
      first_seen_at: now.toISOString(),
      expires_at: new Date(now.getTime() + 3600_000).toISOString(),
    };
    const encoded = encodeAttribution(payload);
    const decoded = decodeAttribution(encoded);
    expect(decoded?.code).toBe("ABC123");
    expect(decoded?.source).toBe("landing");
  });

  test("expired attribution decodes as null", () => {
    const payload = {
      code: "OLD",
      first_seen_at: new Date(Date.now() - 10_000).toISOString(),
      expires_at: new Date(Date.now() - 1000).toISOString(),
    };
    expect(decodeAttribution(encodeAttribution(payload))).toBeNull();
  });

  test("first-write-wins", () => {
    const existing = {
      code: "FIRST",
      first_seen_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 3600_000).toISOString(),
    };
    const incoming = { ...existing, code: "SECOND" };
    expect(shouldReplaceAttribution(existing, incoming)).toBe(false);
    expect(shouldReplaceAttribution(null, incoming)).toBe(true);
  });
});

describe("celebration engine", () => {
  test("emits first_referral only on 0 -> 1", () => {
    const events = detectCelebrations({
      prevQualified: 0,
      nextQualified: 1,
      prevLevel: "newcomer",
      nextLevel: "newcomer",
    });
    expect(events.some((e) => e.kind === "first_referral")).toBe(true);
  });

  test("emits level_up when level changes", () => {
    const events = detectCelebrations({
      prevQualified: 2,
      nextQualified: 3,
      prevLevel: "newcomer",
      nextLevel: "campus_ambassador",
    });
    expect(events.some((e) => e.kind === "level_up")).toBe(true);
  });

  test("dedupeByDay collapses same kind on same day", () => {
    const day = "2026-07-11T10:00:00Z";
    const result = dedupeByDay([
      { kind: "first_referral", created_at: day },
      { kind: "first_referral", created_at: "2026-07-11T15:00:00Z" },
      { kind: "level_up", created_at: day },
    ]);
    expect(result).toHaveLength(2);
  });
});

describe("community derivation", () => {
  test("derives institution + city + state", () => {
    const communities = deriveCommunities({
      institution_name: "IIT Bombay",
      institution_kind: "institute",
      city: "Mumbai",
      state: "Maharashtra",
    });
    expect(communities).toHaveLength(3);
    expect(communities.map((c) => c.kind)).toContain("city");
    expect(communities.map((c) => c.kind)).toContain("state");
  });

  test("slugify normalises input", () => {
    expect(slugify("IIT Bombay!")).toBe("iit-bombay");
  });
});

describe("share metadata", () => {
  test("tags outbound URL with channel", () => {
    const tagged = withChannel("https://x.test/join/ABC", "whatsapp");
    expect(tagged).toContain("utm_source=whatsapp");
    expect(tagged).toContain("utm_medium=referral");
  });

  test("parseChannel normalises unknowns", () => {
    expect(parseChannel("WHATSAPP")).toBe("whatsapp");
    expect(parseChannel("mystery")).toBe("other");
    expect(parseChannel(null)).toBe("other");
  });
});
