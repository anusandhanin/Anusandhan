/**
 * Personalization Signals — silent learner profile (RC1 Experience).
 *
 * We never ask the learner to configure preferences. We infer them
 * from session activity and expose a compact profile that Home, Raman,
 * and the recommender can read.
 *
 * Signals live in localStorage; a durable server-side mirror can be
 * layered on later without changing this surface.
 */

export type StudyHourBucket = "morning" | "afternoon" | "evening" | "night";

export interface PersonalProfile {
  preferred_hour_bucket?: StudyHourBucket;
  preferred_session_length_min?: number;
  most_productive_module?: string;
  favourite_subject?: string;
  learning_pace?: "slow" | "steady" | "fast";
  updated_at: string;
}

interface RawSignals {
  hour_buckets: Record<StudyHourBucket, number>;
  session_lengths_min: number[];
  module_minutes: Record<string, number>;
  subject_minutes: Record<string, number>;
  activities_per_hour: number[];
}

const LS_KEY = "anusandhan.personalization.v1";

function empty(): RawSignals {
  return {
    hour_buckets: { morning: 0, afternoon: 0, evening: 0, night: 0 },
    session_lengths_min: [],
    module_minutes: {}, subject_minutes: {},
    activities_per_hour: [],
  };
}

function read(): RawSignals {
  if (typeof window === "undefined") return empty();
  try { return { ...empty(), ...JSON.parse(window.localStorage.getItem(LS_KEY) ?? "{}") }; }
  catch { return empty(); }
}
function write(s: RawSignals) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

function bucketFor(hour: number): StudyHourBucket {
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  if (hour < 21) return "evening";
  return "night";
}

export interface ActivityObservation {
  module: string;
  subject?: string;
  started_at?: string;
  duration_ms?: number;
}

export function recordActivityObservation(obs: ActivityObservation): void {
  const s = read();
  const startedAt = obs.started_at ? new Date(obs.started_at) : new Date();
  const bucket = bucketFor(startedAt.getHours());
  s.hour_buckets[bucket] = (s.hour_buckets[bucket] ?? 0) + 1;
  const minutes = obs.duration_ms ? Math.max(1, Math.round(obs.duration_ms / 60_000)) : undefined;
  if (typeof minutes === "number") {
    s.session_lengths_min.push(minutes);
    if (s.session_lengths_min.length > 200) s.session_lengths_min.shift();
    s.module_minutes[obs.module] = (s.module_minutes[obs.module] ?? 0) + minutes;
    if (obs.subject) s.subject_minutes[obs.subject] = (s.subject_minutes[obs.subject] ?? 0) + minutes;
  }
  write(s);
}

function median(xs: number[]): number | undefined {
  if (xs.length === 0) return undefined;
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function topKey<K extends string>(m: Record<K, number>): K | undefined {
  let best: K | undefined; let bestV = -Infinity;
  for (const k of Object.keys(m) as K[]) if (m[k] > bestV) { bestV = m[k]; best = k; }
  return best;
}

function inferPace(sessionLengths: number[]): PersonalProfile["learning_pace"] {
  const med = median(sessionLengths);
  if (!med) return undefined;
  if (med >= 45) return "slow";
  if (med >= 20) return "steady";
  return "fast";
}

export function getPersonalProfile(): PersonalProfile {
  const s = read();
  return {
    preferred_hour_bucket: topKey(s.hour_buckets),
    preferred_session_length_min: median(s.session_lengths_min),
    most_productive_module: topKey(s.module_minutes),
    favourite_subject: topKey(s.subject_minutes),
    learning_pace: inferPace(s.session_lengths_min),
    updated_at: new Date().toISOString(),
  };
}

export function resetPersonalProfile(): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
}
