/**
 * RC8 — Orchestrator façade.
 *
 * The one function every surface should call to answer:
 *   "Given everything I know about this student right now,
 *    what should I show them?"
 *
 * Returns a bundle (actions + home layout + optional adapted mission +
 * pending celebrations) so a page can render its slice without wiring
 * every subsystem individually.
 *
 * Pure and deterministic. Data collection (loaders, hooks) is the
 * caller's job — this module never touches the network or storage.
 */
import { recommendActions } from "./recommendation";
import { computeHomeLayout } from "./home-sections";
import { adaptMission, type AdaptedMission, type BaselineMission } from "./mission-adapter";
import { detectMilestones, type Milestone, type MilestoneInput } from "./celebrations";
import type { HomeLayout, OrchestrationSignals, RankedAction } from "./types";

export interface OrchestrationResult {
  actions: RankedAction[];
  primary: RankedAction;
  home: HomeLayout;
  mission?: AdaptedMission;
  milestones: Milestone[];
}

export interface OrchestrateInput {
  signals: OrchestrationSignals;
  baselineMission?: BaselineMission;
  milestoneInput?: MilestoneInput;
}

export function orchestrate({
  signals,
  baselineMission,
  milestoneInput,
}: OrchestrateInput): OrchestrationResult {
  const mission = baselineMission ? adaptMission(baselineMission, signals) : undefined;

  // If the mission was adapted, feed the adapted headline back into the
  // recommendation pass so both surfaces stay consistent.
  const signalsForRanking: OrchestrationSignals = mission
    ? { ...signals, mission: { headline: mission.headline, href: mission.href, rationale: mission.rationale } }
    : signals;

  const actions = recommendActions(signalsForRanking);
  const home = computeHomeLayout(signalsForRanking);
  const milestones = milestoneInput ? detectMilestones(milestoneInput) : [];

  return { actions, primary: actions[0]!, home, mission, milestones };
}
