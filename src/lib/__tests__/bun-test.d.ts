declare module "bun:test" {
  export const describe: (name: string, fn: () => void) => void;
  export const it: (name: string, fn: () => void | Promise<void>) => void;
  export const test: (name: string, fn: () => void | Promise<void>) => void;
  export const beforeAll: (fn: () => void | Promise<void>) => void;
  export const beforeEach: (fn: () => void | Promise<void>) => void;
  export const afterAll: (fn: () => void | Promise<void>) => void;
  export const afterEach: (fn: () => void | Promise<void>) => void;
  interface Matchers {
    toBe(v: unknown): void;
    toEqual(v: unknown): void;
    toContain(v: unknown): void;
    toMatch(v: RegExp | string): void;
    toBeDefined(): void;
    toBeTruthy(): void;
    toBeGreaterThan(v: number): void;
    toBeGreaterThanOrEqual(v: number): void;
    toHaveLength(v: number): void;
    toBeUndefined(): void;
    toBeCloseTo(v: number, precision?: number): void;
    toThrow(v?: unknown): void;
    toBeNull(): void;
    toBeLessThan(v: number): void;
    toBeLessThanOrEqual(v: number): void;
    not: Matchers;

  }
  export const expect: (value: unknown) => Matchers;
}
