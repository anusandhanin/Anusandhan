import type { MetricPoint } from "../types";

export interface AggregatedBucket {
  name: string;
  bucketStart: string;
  bucketEnd: string;
  count: number;
  sum: number;
  min: number;
  max: number;
  avg: number;
  p50?: number;
  p95?: number;
  p99?: number;
}

export function aggregate(
  metrics: MetricPoint[],
  windowMs: number,
): AggregatedBucket[] {
  const buckets = new Map<string, MetricPoint[]>();
  for (const m of metrics) {
    const t = new Date(m.timestamp).getTime();
    const b = Math.floor(t / windowMs) * windowMs;
    const key = `${m.name}::${b}`;
    const arr = buckets.get(key) ?? [];
    arr.push(m);
    buckets.set(key, arr);
  }
  const out: AggregatedBucket[] = [];
  for (const [key, arr] of buckets) {
    const [name, bStr] = key.split("::");
    const bucketStart = new Date(Number(bStr)).toISOString();
    const bucketEnd = new Date(Number(bStr) + windowMs).toISOString();
    const values = arr.map((x) => x.value).sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    const pct = (p: number) =>
      values[Math.min(values.length - 1, Math.floor((p / 100) * values.length))];
    out.push({
      name,
      bucketStart,
      bucketEnd,
      count: values.length,
      sum,
      min: values[0],
      max: values[values.length - 1],
      avg: sum / values.length,
      p50: pct(50),
      p95: pct(95),
      p99: pct(99),
    });
  }
  return out.sort((a, b) => a.bucketStart.localeCompare(b.bucketStart));
}
