/**
 * Deterministic pseudo-random utilities and fake clocks.
 * Every test uses these instead of Math.random / Date.now.
 */

export class SeededRandom {
  private state: number;
  constructor(seed = 1) {
    this.state = seed >>> 0 || 1;
  }
  next(): number {
    // xorshift32
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state / 0xffffffff;
  }
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  pick<T>(list: T[]): T {
    return list[this.int(0, list.length - 1)]!;
  }
}

export class FakeClock {
  constructor(private ms: number = 0) {}
  now(): number {
    return this.ms;
  }
  advance(ms: number): void {
    this.ms += ms;
  }
  set(ms: number): void {
    this.ms = ms;
  }
  isoNow(): string {
    return new Date(this.ms).toISOString();
  }
}

export class IdSequencer {
  constructor(private prefix = "id", private n = 0) {}
  next(): string {
    this.n += 1;
    return `${this.prefix}_${this.n}`;
  }
  reset(): void {
    this.n = 0;
  }
}

export function deterministicUuid(seed: string): string {
  // stable, non-cryptographic hash → v4-looking string
  let h1 = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h1 ^= seed.charCodeAt(i);
    h1 = (h1 * 0x01000193) >>> 0;
  }
  const hex = h1.toString(16).padStart(8, "0");
  return `${hex}-0000-4000-8000-000000000000`;
}
