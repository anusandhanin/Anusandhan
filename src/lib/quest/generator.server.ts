/**
 * Raman Quest — server-only generator.
 *
 * Calls the Lovable AI Gateway to turn a source (chapter / document / note
 * / mock / PYQ) into a QuestBlueprint. Includes a deterministic fallback
 * so we never ship a broken empty quest.
 */
import type { ChallengePayload, QuestBlueprint, QuestDifficulty, QuestRoom } from "./types";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

export type GeneratorContext = {
  sourceLabel: string;              // "Chapter: Constitutional Framework"
  contextSnippet?: string;          // raw text/notes/mock summary (<= 12k chars)
  exam?: string | null;
  subject?: string | null;
  chapter?: string | null;
  difficulty: QuestDifficulty;
  roomCount?: number;               // default 5
  conceptHints?: string[];          // known weak concepts, PYQ tags…
};

const SYSTEM = `You are Raman, an expert study mentor. You design "Quests" — short interactive learning adventures. Each Quest has 4–6 rooms; each room uses ONE of these challenge kinds:

- lightning-match: 5–8 concept↔definition pairs
- timeline-builder: 4–7 ordered events/steps
- classification: 2–4 buckets, 6–10 items across them
- mcq-room: 3–5 multiple-choice questions with 4 options each

You return ONLY JSON matching the schema below. Every "conceptKey" is a short kebab-case tag (e.g. "photosynthesis-light-reactions"). Vary challenge kinds across the quest — no two adjacent rooms should share a kind unless there is only one meaningful kind for the material. Difficulty scales like this: gentle = smaller item counts, obvious distractors; balanced = default; intense = maximum item counts, subtle distractors.`;

type AiQuestJson = {
  title: string;
  subtitle?: string;
  conceptKeys?: string[];
  rooms: Array<{
    role: QuestRoom["role"];
    title: string;
    subtitle?: string;
    challenge: ChallengePayload;
  }>;
};

export async function generateQuestBlueprint(
  apiKey: string,
  ctx: GeneratorContext,
): Promise<QuestBlueprint & { title: string; subtitle: string | null }> {
  const roomCount = ctx.roomCount ?? 5;
  const userPrompt = [
    `Source: ${ctx.sourceLabel}`,
    ctx.exam ? `Exam: ${ctx.exam}` : null,
    ctx.subject ? `Subject: ${ctx.subject}` : null,
    ctx.chapter ? `Chapter: ${ctx.chapter}` : null,
    `Difficulty: ${ctx.difficulty}`,
    `Target rooms: ${roomCount}`,
    ctx.conceptHints?.length ? `Concept hints to weight: ${ctx.conceptHints.join(", ")}` : null,
    ctx.contextSnippet
      ? `\nMaterial excerpt (may be partial):\n"""\n${ctx.contextSnippet.slice(0, 12000)}\n"""`
      : null,
    "",
    "Return JSON with this shape:",
    `{
      "title": "…",
      "subtitle": "…",
      "conceptKeys": ["…"],
      "rooms": [
        { "role": "briefing"|"warmup"|"core"|"puzzle"|"application"|"boss"|"reflection",
          "title": "…", "subtitle": "…",
          "challenge": { ... one of the four kinds above ... } }
      ]
    }`,
  ].filter(Boolean).join("\n");

  try {
    const res = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Gateway ${res.status}: ${body.slice(0, 400)}`);
    }
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as AiQuestJson;
    const rooms = normaliseRooms(parsed.rooms);
    if (!rooms.length) throw new Error("empty rooms");
    return {
      title: parsed.title || defaultTitle(ctx),
      subtitle: parsed.subtitle ?? null,
      version: 1,
      conceptKeys: dedupe([
        ...(parsed.conceptKeys ?? []),
        ...(ctx.conceptHints ?? []),
        ...rooms.flatMap(collectRoomConceptKeys),
      ]),
      rooms,
    };
  } catch (err) {
    // Deterministic fallback so a gateway blip never blocks a student.
    console.warn("[quest] generator falling back:", err);
    return fallbackBlueprint(ctx);
  }
}

function normaliseRooms(rooms: AiQuestJson["rooms"] | undefined): QuestRoom[] {
  if (!Array.isArray(rooms)) return [];
  return rooms
    .filter((r) => r && r.challenge && typeof r.challenge.kind === "string")
    .map((r, i) => ({
      id: `room-${i + 1}`,
      role: r.role ?? (i === 0 ? "warmup" : i === rooms.length - 1 ? "boss" : "core"),
      title: r.title ?? `Room ${i + 1}`,
      subtitle: r.subtitle,
      challenge: normaliseChallenge(r.challenge),
    }));
}

function normaliseChallenge(c: ChallengePayload): ChallengePayload {
  switch (c.kind) {
    case "lightning-match":
      return { ...c, pairs: (c.pairs ?? []).slice(0, 8).map((p, i) => ({ id: p.id ?? `p${i}`, left: p.left, right: p.right, conceptKey: p.conceptKey })) };
    case "timeline-builder":
      return { ...c, events: (c.events ?? []).slice(0, 7).map((e, i) => ({ id: e.id ?? `e${i}`, label: e.label, detail: e.detail, conceptKey: e.conceptKey })) };
    case "classification":
      return {
        ...c,
        buckets: (c.buckets ?? []).slice(0, 4).map((b, i) => ({ id: b.id ?? `b${i}`, label: b.label })),
        items: (c.items ?? []).slice(0, 12).map((it, i) => ({ id: it.id ?? `i${i}`, label: it.label, bucketId: it.bucketId, conceptKey: it.conceptKey })),
      };
    case "mcq-room":
      return { ...c, questions: (c.questions ?? []).slice(0, 5).map((q, i) => ({ id: q.id ?? `q${i}`, prompt: q.prompt, options: q.options.slice(0, 4), correctIndex: Math.max(0, Math.min(3, q.correctIndex ?? 0)), explanation: q.explanation, conceptKey: q.conceptKey })) };
  }
}

function collectRoomConceptKeys(room: QuestRoom): string[] {
  const c = room.challenge;
  switch (c.kind) {
    case "lightning-match":  return c.pairs.map((p) => p.conceptKey).filter(Boolean) as string[];
    case "timeline-builder": return c.events.map((e) => e.conceptKey).filter(Boolean) as string[];
    case "classification":   return c.items.map((i) => i.conceptKey).filter(Boolean) as string[];
    case "mcq-room":         return c.questions.map((q) => q.conceptKey).filter(Boolean) as string[];
  }
}

function dedupe<T>(xs: T[]): T[] { return Array.from(new Set(xs)); }

function defaultTitle(ctx: GeneratorContext): string {
  return `Quest: ${ctx.chapter ?? ctx.subject ?? ctx.sourceLabel}`;
}

/** Simple, always-works fallback quest so the flow is never dead-ended. */
function fallbackBlueprint(ctx: GeneratorContext): QuestBlueprint & { title: string; subtitle: string | null } {
  const label = ctx.chapter ?? ctx.subject ?? ctx.sourceLabel;
  return {
    title: `Warm-up Quest: ${label}`,
    subtitle: "A quick adventure to get you started while Raman prepares deeper content.",
    version: 1,
    conceptKeys: ctx.conceptHints ?? [],
    rooms: [
      {
        id: "room-1", role: "warmup", title: "Reflection warm-up",
        challenge: {
          kind: "mcq-room",
          title: "Warm-up",
          instruction: "Pick the option that best matches your current confidence.",
          questions: [{
            id: "q1",
            prompt: `Before we begin, how confident do you feel about ${label}?`,
            options: ["Not at all — I need the basics", "Somewhat — I've seen it before", "Pretty confident", "I could teach it"],
            correctIndex: 1,
            explanation: "There is no wrong answer here — Raman uses this to shape the next rooms.",
          }],
        },
      },
      {
        id: "room-2", role: "reflection", title: "Set your intention",
        challenge: {
          kind: "classification",
          title: "What do you want out of this session?",
          instruction: "Drop each goal into the bucket that matters most to you today.",
          buckets: [
            { id: "b1", label: "Priority now" }, { id: "b2", label: "Later" },
          ],
          items: [
            { id: "i1", label: "Master the definitions", bucketId: "b1" },
            { id: "i2", label: "Solve numerical problems", bucketId: "b1" },
            { id: "i3", label: "Recall diagrams", bucketId: "b2" },
            { id: "i4", label: "Skim the whole chapter", bucketId: "b2" },
          ],
        },
      },
    ],
  };
}
