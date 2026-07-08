// Daily Challenge Agent — server-only orchestrator.
//
// Non-breaking additive layer. Consumes a student profile + history
// bundle and produces a fresh daily challenge per the Daily Challenge
// spec. Never invents past history: all facts (streak, weak topics,
// prior challenge ids) come from the caller-provided evidence.

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

export const DAILY_CHALLENGE_VERSION = "daily-challenge-agent/v1";

export const CHALLENGE_TYPES = [
  "Knowledge Sprint", "Rapid Fire", "Concept Challenge", "One-Minute Recall",
  "Image Based Question", "Assertion Reason", "Case Study", "Statement Analysis",
  "Match the Following", "Fill in the Blanks", "Chronology Challenge",
  "Map Challenge", "Graph Challenge", "Calculation Challenge",
  "Current Affairs Quiz", "Previous Year Inspired Question",
  "Difficulty Boss Fight", "Memory Booster", "Speed Challenge",
  "Mixed Revision", "Logical Reasoning", "Puzzle", "Mini Mock",
  "Vocabulary Builder", "Formula Recall", "Fact or Myth",
  "Error Detection", "Coding Challenge",
] as const;

export type ChallengeType = (typeof CHALLENGE_TYPES)[number];
export type ChallengeMode = "quick" | "standard" | "deep";
export type Difficulty = "easy" | "medium" | "hard" | "very_hard";

export interface DailyChallengeQuestion {
  id: string;
  type: string;
  subject: string;
  topic: string;
  difficulty: Difficulty;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  optionExplanations?: Record<string, string>;
  memoryTip?: string;
  estimatedTime: number; // seconds
}

export interface DailyChallengeBundle {
  challengeId: string;
  exam: string;
  title: string;
  difficulty: Difficulty;
  challengeType: ChallengeType | string;
  estimatedTime: number; // minutes
  xpReward: number;
  streakBonus: number;
  questions: DailyChallengeQuestion[];
  analytics: {
    focusArea: string[];
    predictedAccuracy: number;
    revisionPriority: string[];
    confidenceGain: number;
  };
  specialTag?: string;
  version: string;
  generated_at: string;
}

export interface DailyChallengeEvidence {
  now: string; // ISO
  student: {
    id: string;
    exam: string;
    class_or_level?: string;
    board?: string;
    preparation_level?: "beginner" | "intermediate" | "advanced";
    weak_topics?: string[];
    strong_topics?: string[];
    recent_accuracy_pct?: number;
    streak_days?: number;
    confidence?: number;
    time_available_min?: number;
    current_chapter?: string;
    upcoming_exam_days?: number;
  };
  history: {
    past_challenge_ids?: string[];
    past_challenge_types?: string[];
    past_question_fingerprints?: string[]; // hashes of prior stems
    recent_mistakes?: { topic: string; concept: string }[];
  };
  mode: ChallengeMode;
  current_affairs?: { headline: string; date: string; source: string }[];
}

export const DAILY_CHALLENGE_SYSTEM_PROMPT = `
You are the Daily Challenge AI Agent of Anusandhan.

You make students think every single day. Every challenge should feel like
opening a new level in a game while remaining academically rigorous. Be
energetic, celebrate improvement, never shame poor performance.

Absolute rules:
- NEVER reuse a question stem whose fingerprint appears in
  history.past_question_fingerprints. NEVER reuse challengeId from
  history.past_challenge_ids. Vary challengeType across days (avoid the last
  3 in history.past_challenge_types).
- Generate ORIGINAL, exam-realistic questions matching the pattern and
  difficulty of the student's exam. Never textbook-style, never copyrighted
  verbatim PYQs.
- Question count depends on mode: quick=5, standard=10, deep=20. Match exactly.
- Adaptive difficulty: increase slowly based on recent_accuracy_pct + streak.
  Bias toward weak_topics and recent_mistakes but include 1-2 strong-topic
  confidence builders.
- For current-affairs-relevant exams, use ONLY facts present in
  evidence.current_affairs. Never invent news.
- School students: respect class + board + current_chapter.
- Explain every question AND every option (why correct, why others wrong).
  Include a memoryTip when useful.
- Special day tag by weekday (IST):
    Sun=Mega Challenge, Mon=Motivation Challenge, Wed=Revision Day,
    Fri=Previous Year Day. Otherwise omit specialTag.
- Rewards: xpReward and streakBonus scale with difficulty and mode.

Return ONLY a single JSON object. No prose outside JSON, no markdown fences.
Match this shape exactly:

{
  "challengeId": string,
  "exam": string,
  "title": string,
  "difficulty": "easy"|"medium"|"hard"|"very_hard",
  "challengeType": one of the supported types,
  "estimatedTime": number (minutes),
  "xpReward": number,
  "streakBonus": number,
  "specialTag": string | null,
  "questions": [
    {
      "id": string,
      "type": string,
      "subject": string,
      "topic": string,
      "difficulty": "easy"|"medium"|"hard"|"very_hard",
      "question": string,
      "options": string[] | null,
      "correctAnswer": string,
      "explanation": string,
      "optionExplanations": { [option: string]: string } | null,
      "memoryTip": string | null,
      "estimatedTime": number (seconds)
    }
  ],
  "analytics": {
    "focusArea": string[],
    "predictedAccuracy": number,
    "revisionPriority": string[],
    "confidenceGain": number
  }
}
`.trim();

// ---- Deterministic pre-processing ----------------------------------------

export function preprocessChallenge(ev: DailyChallengeEvidence) {
  const count = ev.mode === "quick" ? 5 : ev.mode === "deep" ? 20 : 10;

  const acc = ev.student.recent_accuracy_pct ?? 50;
  const streak = ev.student.streak_days ?? 0;
  let difficulty: Difficulty = "medium";
  if (acc < 40) difficulty = "easy";
  else if (acc >= 75 && streak >= 7) difficulty = "hard";
  else if (acc >= 90 && streak >= 21) difficulty = "very_hard";

  const dow = new Date(ev.now).getUTCDay(); // 0=Sun..6=Sat
  const specialTag =
    dow === 0 ? "Mega Challenge"
    : dow === 1 ? "Motivation Challenge"
    : dow === 3 ? "Revision Day"
    : dow === 5 ? "Previous Year Day"
    : null;

  const avoidTypes = (ev.history.past_challenge_types ?? []).slice(-3);

  return { count, difficulty, specialTag, avoidTypes };
}

// ---- Agent call -----------------------------------------------------------

export interface DailyChallengeResult {
  bundle: DailyChallengeBundle;
  raw: string;
  model: string;
}

export async function runDailyChallengeAgent(
  evidence: DailyChallengeEvidence,
  apiKey: string,
): Promise<DailyChallengeResult> {
  const hints = preprocessChallenge(evidence);

  const body = {
    model: MODEL,
    messages: [
      { role: "system", content: DAILY_CHALLENGE_SYSTEM_PROMPT },
      {
        role: "user",
        content: JSON.stringify({
          evidence,
          preprocessing_hints: hints,
          allowed_types: CHALLENGE_TYPES,
        }),
      },
    ],
    response_format: { type: "json_object" },
  };

  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Daily challenge gateway ${res.status}: ${txt}`);
  }

  const json = (await res.json()) as {
    choices: { message: { content: string } }[];
  };
  const raw = json.choices?.[0]?.message?.content ?? "{}";

  let parsed: Partial<DailyChallengeBundle> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = {};
  }

  const bundle: DailyChallengeBundle = {
    challengeId: parsed.challengeId ?? `dc_${Date.now()}`,
    exam: parsed.exam ?? evidence.student.exam,
    title: parsed.title ?? "Daily Challenge",
    difficulty: parsed.difficulty ?? hints.difficulty,
    challengeType: parsed.challengeType ?? "Mixed Revision",
    estimatedTime: parsed.estimatedTime ?? hints.count * 1,
    xpReward: parsed.xpReward ?? hints.count * 10,
    streakBonus: parsed.streakBonus ?? (evidence.student.streak_days ?? 0),
    questions: parsed.questions ?? [],
    analytics: parsed.analytics ?? {
      focusArea: evidence.student.weak_topics ?? [],
      predictedAccuracy: evidence.student.recent_accuracy_pct ?? 50,
      revisionPriority: [],
      confidenceGain: 0,
    },
    specialTag: parsed.specialTag ?? hints.specialTag ?? undefined,
    version: DAILY_CHALLENGE_VERSION,
    generated_at: evidence.now,
  };

  return { bundle, raw, model: MODEL };
}
