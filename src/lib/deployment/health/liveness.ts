export function liveness(): { status: "ok"; uptimeMs: number; timestamp: string } {
  const start = (liveness as unknown as { _start?: number })._start ?? Date.now();
  (liveness as unknown as { _start?: number })._start = start;
  return { status: "ok", uptimeMs: Date.now() - start, timestamp: new Date().toISOString() };
}
