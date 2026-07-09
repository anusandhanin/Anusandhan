import type { RetentionPolicy } from "../types";

export const DEFAULT_RETENTION: RetentionPolicy = {
  rawEventsDays: 30,
  metricsYears: 2,
  aggregatedForever: true,
  auditForever: true,
  reportsForever: true,
  replayDataDays: 180,
};

export function isExpired(
  timestamp: string,
  policy: { days?: number; years?: number },
  now = Date.now(),
): boolean {
  const t = new Date(timestamp).getTime();
  const days = policy.days ?? (policy.years ? policy.years * 365 : 0);
  if (!days) return false;
  return now - t > days * 24 * 60 * 60 * 1000;
}
