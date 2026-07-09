/**
 * Cheap batching + concurrency helper for parallel optimization scenarios.
 * Additive; consumers opt in by importing directly.
 */
export async function parallelMap<T, R>(
  items: T[],
  worker: (item: T, index: number) => Promise<R>,
  concurrency = 8,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const i = cursor++;
      if (i >= items.length) return;
      results[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
}

export interface DependencyNode<T> {
  id: string;
  data: T;
  dependsOn?: string[];
}

/** Group nodes into topological waves that can run in parallel. */
export function planWaves<T>(nodes: DependencyNode<T>[]): DependencyNode<T>[][] {
  const done = new Set<string>();
  const remaining = new Map(nodes.map((n) => [n.id, n]));
  const waves: DependencyNode<T>[][] = [];
  while (remaining.size) {
    const wave = [...remaining.values()].filter((n) => (n.dependsOn ?? []).every((d) => done.has(d)));
    if (!wave.length) throw new Error("cycle detected in dependency graph");
    for (const n of wave) {
      done.add(n.id);
      remaining.delete(n.id);
    }
    waves.push(wave);
  }
  return waves;
}
