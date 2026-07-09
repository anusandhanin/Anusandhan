import type { Check } from "./types";
import { securityCheck } from "./security/check";
import { performanceCheck, loadCheck } from "./performance/check";
import { providerCheck } from "./providers/check";
import { cacheCheck } from "./cache/check";
import { recoveryCheck } from "./recovery/check";
import { evaluationCheck } from "./evaluation/check";
import { knowledgeGraphCheck } from "./knowledge-graph/check";
import { eventReplayCheck } from "./events/check";
import { workflowReplayCheck } from "./workflow/check";
import { monitoringCheck } from "./monitoring/check";
import { costCheck } from "./cost/check";
import { accessibilityCheck } from "./accessibility/check";
import { documentationCheck } from "./documentation/check";

/** Canonical launch checklist. Order does not affect scoring but shapes reports. */
export const DEFAULT_CHECKS: Check[] = [
  securityCheck,
  performanceCheck,
  loadCheck,
  providerCheck,
  cacheCheck,
  recoveryCheck,
  evaluationCheck,
  knowledgeGraphCheck,
  eventReplayCheck,
  workflowReplayCheck,
  monitoringCheck,
  costCheck,
  accessibilityCheck,
  documentationCheck,
];
