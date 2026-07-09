import type { TrendPoint, TrendSeries } from "../shared/types";

export interface TrendOptions {
  bucketMs?: number; // default 1 hour
  metricName: string;
}

export function buildTrend(
  values: Array<{ timestamp: number; value: number }>,
  opts: TrendOptions,
): TrendSeries {
  const bucket = opts.bucketMs ?? 60 * 60 * 1000;
  const buckets = new Map<number, number[]>();
  for (const v of values) {
    const key = Math.floor(v.timestamp / bucket) * bucket;
    const b = buckets.get(key) ?? [];
    b.push(v.value);
    buckets.set(key, b);
  }
  const sortedKeys = [...buckets.keys()].sort((a, b) => a - b);
  const points: TrendPoint[] = sortedKeys.map((k) => {
    const vs = buckets.get(k)!;
    return { bucket: new Date(k).toISOString(), value: vs.reduce((a, b) => a + b, 0) / vs.length };
  });

  const first = points[0]?.value ?? 0;
  const last = points[points.length - 1]?.value ?? 0;
  const changePct = first === 0 ? 0 : ((last - first) / first) * 100;
  const direction: TrendSeries["direction"] =
    changePct > 2 ? "up" : changePct < -2 ? "down" : "flat";

  return { metric: opts.metricName, points, direction, changePct };
}
