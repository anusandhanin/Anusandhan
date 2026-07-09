export class AssertionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssertionError";
  }
}

function fail(message: string): never {
  throw new AssertionError(message);
}

export const assert = {
  ok(value: unknown, message = "Expected truthy value"): asserts value {
    if (!value) fail(message);
  },
  equal<T>(actual: T, expected: T, message?: string): void {
    if (actual !== expected) {
      fail(message ?? `Expected ${String(expected)}, received ${String(actual)}`);
    }
  },
  deepEqual(actual: unknown, expected: unknown, message?: string): void {
    const a = JSON.stringify(actual);
    const b = JSON.stringify(expected);
    if (a !== b) fail(message ?? `Deep equality failed:\n  actual:   ${a}\n  expected: ${b}`);
  },
  throws(fn: () => unknown, matcher?: RegExp | string): void {
    try {
      fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (matcher instanceof RegExp && !matcher.test(msg)) {
        fail(`Expected error matching ${matcher}, got: ${msg}`);
      }
      if (typeof matcher === "string" && !msg.includes(matcher)) {
        fail(`Expected error containing "${matcher}", got: ${msg}`);
      }
      return;
    }
    fail("Expected function to throw");
  },
  async rejects(fn: () => Promise<unknown>, matcher?: RegExp | string): Promise<void> {
    try {
      await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (matcher instanceof RegExp && !matcher.test(msg)) {
        fail(`Expected rejection matching ${matcher}, got: ${msg}`);
      }
      if (typeof matcher === "string" && !msg.includes(matcher)) {
        fail(`Expected rejection containing "${matcher}", got: ${msg}`);
      }
      return;
    }
    fail("Expected promise to reject");
  },
  includes<T>(haystack: T[], needle: T, message?: string): void {
    if (!haystack.includes(needle)) {
      fail(message ?? `Expected list to include ${String(needle)}`);
    }
  },
  matches(value: string, re: RegExp, message?: string): void {
    if (!re.test(value)) fail(message ?? `Expected "${value}" to match ${re}`);
  },
};
