/**
 * Raman Mentor — Intervention Engine.
 * Maps a ranked weak topic to a coherent recovery playbook that reuses
 * existing surfaces (notes, tutor, flashcards, mind maps, practice,
 * PYQs, mini mock, revision). Never invokes engines directly — emits
 * declarative actions that the Raman Experience layer executes.
 */
import { publishMentorEvent } from "./mentor-events";
import type { WeakTopicScore } from "./weak-topic-engine";

export type InterventionKind =
  | "notes"
  | "ai-tutor"
  | "flashcards"
  | "mind-map"
  | "video"
  | "practice"
  | "pyq"
  | "mini-mock"
  | "revision";

export interface InterventionAction {
  kind: InterventionKind;
  title: string;
  reason: string;
  estimated_minutes: number;
  priority: number; // 0..1
}

export interface InterventionPlaybook {
  concept_id: string;
  score: number;
  urgency: WeakTopicScore["urgency"];
  actions: InterventionAction[];
  explain: {
    why: string;
    evidence: string[];
    expected_gain: string;
    if_ignored: string;
    confidence: number;
  };
}

function playbookFor(topic: WeakTopicScore): InterventionAction[] {
  const actions: InterventionAction[] = [];

  // Baseline: refresh understanding.
  actions.push({
    kind: "notes", title: "Skim smart notes for this concept",
    reason: "Rebuild the mental model before drilling.",
    estimated_minutes: 8, priority: 0.6,
  });

  if (topic.severity > 0.6) {
    actions.push({
      kind: "ai-tutor", title: "Ask Raman for a worked example",
      reason: "Low mastery — need a guided walkthrough.",
      estimated_minutes: 10, priority: 0.85,
    });
    actions.push({
      kind: "mind-map", title: "Open the concept mind map",
      reason: "Visualize dependencies to anchor recall.",
      estimated_minutes: 6, priority: 0.55,
    });
  }

  actions.push({
    kind: "flashcards", title: "Drill 10 targeted flashcards",
    reason: "Space repetition rebuilds retention fastest.",
    estimated_minutes: 8, priority: 0.75,
  });

  if (topic.frequency > 0 || topic.severity > 0.4) {
    actions.push({
      kind: "practice", title: "Solve 5 targeted practice questions",
      reason: "Convert understanding into problem-solving reps.",
      estimated_minutes: 12, priority: 0.8,
    });
  }

  if (topic.weightage > 0.5) {
    actions.push({
      kind: "pyq", title: "Attempt previous-year questions on this concept",
      reason: "High exam weightage — pattern-match to real papers.",
      estimated_minutes: 15, priority: 0.7,
    });
  }

  if (topic.urgency > 0.6) {
    actions.push({
      kind: "mini-mock", title: "Take a 15-min mini mock on this concept",
      reason: "Exam window is tight — verify readiness under time.",
      estimated_minutes: 15, priority: 0.9,
    });
  }

  actions.push({
    kind: "revision", title: "Schedule a spaced revision in 3 days",
    reason: "Lock the gain before it decays.",
    estimated_minutes: 5, priority: 0.5,
  });

  return actions.sort((a, b) => b.priority - a.priority);
}

export function buildIntervention(topic: WeakTopicScore): InterventionPlaybook {
  const actions = playbookFor(topic);
  const evidence: string[] = [
    `severity ${Math.round(topic.severity * 100)}%`,
    `weightage ${Math.round(topic.weightage * 100)}%`,
    `urgency ${Math.round(topic.urgency * 100)}%`,
    ...(topic.reasons ?? []),
  ];
  const confidence = Math.min(
    1,
    0.4 + topic.severity * 0.3 + topic.frequency * 0.3,
  );
  return {
    concept_id: topic.concept_id,
    score: topic.score,
    urgency: topic.urgency,
    actions,
    explain: {
      why: `${topic.concept_id} is a priority weak topic.`,
      evidence,
      expected_gain: topic.severity > 0.6
        ? "Meaningful mastery lift within 2–3 sessions."
        : "Incremental reinforcement; retention will hold longer.",
      if_ignored: topic.urgency > 0.6
        ? "Likely to cost marks in the next mock."
        : "Gap will widen and drag adjacent concepts down.",
      confidence,
    },
  };
}

export function buildInterventions(
  topics: WeakTopicScore[],
  opts: { user_id: string; limit?: number },
): InterventionPlaybook[] {
  const limit = opts.limit ?? 5;
  const playbooks = topics.slice(0, limit).map(buildIntervention);
  for (const pb of playbooks) {
    publishMentorEvent({
      user_id: opts.user_id,
      name: "mentor.intervention.triggered",
      payload: {
        concept_id: pb.concept_id,
        score: pb.score,
        action_kinds: pb.actions.map((a) => a.kind),
      },
    });
  }
  return playbooks;
}
