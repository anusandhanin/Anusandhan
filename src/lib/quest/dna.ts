/**
 * Raman Quest — Quest DNA.
 *
 * Pure derivation of a quest's identity: mission, learning objective,
 * follow-up suggestion, ambient tone. Reads only the existing
 * QuestDefinition + theme — no schema changes, no network. Deterministic.
 */
import type { QuestDefinition, QuestDifficulty } from "./types";
import { themeForSubject, type QuestTheme } from "./themes";

export type QuestDna = {
  theme: QuestTheme;
  mission: string;              // one-liner adventure framing
  learningObjective: string;    // what the student will be able to do
  ambientStyle: "calm" | "focused" | "intense";
  prerequisiteConcepts: string[];
  relatedConcepts: string[];
  followUpSuggestion: string;   // recommended next chapter/topic label
  estimatedMinutes: number;
};

const MISSIONS: Record<string, string> = {
  biology:     "Repair the Cellular Network",
  physics:     "Stabilize the Innovation Reactor",
  chemistry:   "Balance the Molecular Lab",
  history:     "Restore the Civilization Archive",
  geography:   "Chart the Expedition Route",
  mathematics: "Unlock the Proof Engine",
  programming: "Boot the Code Terminal",
  default:     "Complete today's mission",
};

const OBJECTIVES: Record<QuestDifficulty, string> = {
  gentle:   "Recognize the core ideas and use them once.",
  balanced: "Apply the concepts confidently across varied prompts.",
  intense:  "Reason through edge cases and defend your answer.",
};

export function deriveQuestDna(quest: QuestDefinition): QuestDna {
  const theme = themeForSubject(quest.subject);
  const mission = MISSIONS[theme.id] ?? MISSIONS.default;
  const ambientStyle: QuestDna["ambientStyle"] =
    quest.difficulty === "intense" ? "intense"
    : quest.difficulty === "gentle" ? "calm" : "focused";
  const keys = quest.conceptKeys ?? [];
  return {
    theme,
    mission,
    learningObjective: OBJECTIVES[quest.difficulty],
    ambientStyle,
    prerequisiteConcepts: keys.slice(0, 2),
    relatedConcepts: keys.slice(2, 6),
    followUpSuggestion: quest.chapter
      ? `Next: extend to ${quest.chapter} applications`
      : quest.subject
        ? `Next: another ${quest.subject} adventure`
        : "Next: a fresh Raman Quest",
    estimatedMinutes: quest.estimatedMinutes,
  };
}
