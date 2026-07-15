/**
 * Raman Quest — core types.
 *
 * Every Quest is a series of Rooms. Every Room hosts a Challenge whose
 * payload matches its kind. Everything is JSON-serialisable so blueprints
 * round-trip through the database.
 */

export type QuestSourceKind =
  | "chapter" | "document" | "note" | "mock" | "pyq" | "manual";

export type QuestDifficulty = "gentle" | "balanced" | "intense";

export type ChallengeKind =
  | "lightning-match"
  | "timeline-builder"
  | "classification"
  | "mcq-room";

/** Lightning Match — connect A pairs to B pairs. */
export type LightningMatchPayload = {
  kind: "lightning-match";
  title: string;
  instruction: string;
  pairs: Array<{ id: string; left: string; right: string; conceptKey?: string }>;
};

/** Timeline Builder — arrange steps/events in the correct order. */
export type TimelineBuilderPayload = {
  kind: "timeline-builder";
  title: string;
  instruction: string;
  /** Ordered list — presented shuffled to the student. */
  events: Array<{ id: string; label: string; detail?: string; conceptKey?: string }>;
};

/** Classification — drop items into the correct bucket. */
export type ClassificationPayload = {
  kind: "classification";
  title: string;
  instruction: string;
  buckets: Array<{ id: string; label: string }>;
  items: Array<{ id: string; label: string; bucketId: string; conceptKey?: string }>;
};

/** MCQ Room — 1..N multiple-choice questions (warm-up / boss). */
export type McqRoomPayload = {
  kind: "mcq-room";
  title: string;
  instruction: string;
  questions: Array<{
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation?: string;
    conceptKey?: string;
  }>;
};

export type ChallengePayload =
  | LightningMatchPayload
  | TimelineBuilderPayload
  | ClassificationPayload
  | McqRoomPayload;

export type QuestRoomRole =
  | "briefing" | "warmup" | "core" | "puzzle" | "application" | "boss" | "reflection";

export type QuestRoom = {
  id: string;
  role: QuestRoomRole;
  title: string;
  subtitle?: string;
  challenge: ChallengePayload;
};

export type QuestBlueprint = {
  version: 1;
  rooms: QuestRoom[];
  conceptKeys: string[];
};

export type QuestDefinition = {
  id: string;
  ownerId: string;
  title: string;
  subtitle: string | null;
  sourceKind: QuestSourceKind;
  sourceId: string | null;
  exam: string | null;
  subject: string | null;
  chapter: string | null;
  difficulty: QuestDifficulty;
  estimatedMinutes: number;
  conceptKeys: string[];
  blueprint: QuestBlueprint;
  createdAt: string;
  updatedAt: string;
};

export type QuestAttemptStatus = "in_progress" | "completed" | "abandoned";
export type QuestMedal = "bronze" | "silver" | "gold" | "diamond" | "master" | "legend";

export type QuestAttempt = {
  id: string;
  userId: string;
  questId: string;
  status: QuestAttemptStatus;
  currentRoomIndex: number;
  hintsUsed: number;
  retries: number;
  accuracyPct: number | null;
  avgTimeMs: number | null;
  medal: QuestMedal | null;
  xpEarned: number;
  startedAt: string;
  completedAt: string | null;
  updatedAt: string;
};

/** Result the challenge component reports after the student submits a room. */
export type RoomResult = {
  accuracyPct: number;   // 0..100
  timeMs: number;        // wall-clock spent inside the room
  hintsUsed: number;
  correctItemCount: number;
  totalItemCount: number;
  conceptKeys: string[];
};

/** Props every challenge component receives. */
export type ChallengeProps<P extends ChallengePayload = ChallengePayload> = {
  payload: P;
  onSubmit: (result: RoomResult) => void;
  onHint: () => void;
};
