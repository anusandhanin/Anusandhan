/**
 * Metrics registry + snapshot. In-memory reference; pluggable exporter hooks.
 */
import type { MetricPoint } from "./types";

type Aggregate = {
  count: number;
  sum: number;
  min: number;
  max: number;
  last: number;
};

const counters = new Map<string, number>();
const timings = new Map<string, Aggregate>();
const gauges = new Map<string, number>();
const tagsFor = new Map<string, Record<string, string>>();

function key(name: string, tags?: Record<string, string>) {
  if (!tags) return name;
  const parts = Object.entries(tags)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`);
  return parts.length ? `${name}{${parts.join(",")}}` : name;
}

export function incr(name: string, value = 1, tags?: Record<string, string>) {
  const k = key(name, tags);
  counters.set(k, (counters.get(k) ?? 0) + value);
  if (tags) tagsFor.set(k, tags);
}

export function timing(name: string, ms: number, tags?: Record<string, string>) {
  const k = key(name, tags);
  const a = timings.get(k) ?? { count: 0, sum: 0, min: Infinity, max: -Infinity, last: 0 };
  a.count++;
  a.sum += ms;
  a.min = Math.min(a.min, ms);
  a.max = Math.max(a.max, ms);
  a.last = ms;
  timings.set(k, a);
  if (tags) tagsFor.set(k, tags);
}

export function gauge(name: string, value: number, tags?: Record<string, string>) {
  const k = key(name, tags);
  gauges.set(k, value);
  if (tags) tagsFor.set(k, tags);
}

export function snapshot(): MetricPoint[] {
  const now = new Date().toISOString();
  const out: MetricPoint[] = [];
  for (const [k, v] of counters) out.push({ name: k, value: v, unit: "count", tags: tagsFor.get(k), taken_at: now });
  for (const [k, a] of timings) {
    out.push({ name: `${k}.avg`, value: a.count ? a.sum / a.count : 0, unit: "ms", tags: tagsFor.get(k), taken_at: now });
    out.push({ name: `${k}.p_max`, value: a.max, unit: "ms", tags: tagsFor.get(k), taken_at: now });
  }
  for (const [k, v] of gauges) out.push({ name: k, value: v, tags: tagsFor.get(k), taken_at: now });
  return out;
}

export function reset() {
  counters.clear();
  timings.clear();
  gauges.clear();
  tagsFor.clear();
}
