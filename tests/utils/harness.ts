/**
 * Canonical test harness for the Raman platform.
 *
 * Zero runtime dependencies — the suites defined here are portable and can
 * be executed by any runner (vitest, node --test, or the built-in
 * `runSuite` helper below). This keeps the framework fully additive.
 */

export type TestFn = () => void | Promise<void>;

export interface TestCase {
  name: string;
  fn: TestFn;
  skip?: boolean;
  only?: boolean;
  tags?: string[];
}

export interface TestSuite {
  name: string;
  tests: TestCase[];
  beforeAll?: TestFn;
  afterAll?: TestFn;
  beforeEach?: TestFn;
  afterEach?: TestFn;
}

export interface SuiteBuilder {
  test(name: string, fn: TestFn, opts?: Partial<TestCase>): void;
  skip(name: string, fn: TestFn): void;
  only(name: string, fn: TestFn): void;
  beforeAll(fn: TestFn): void;
  afterAll(fn: TestFn): void;
  beforeEach(fn: TestFn): void;
  afterEach(fn: TestFn): void;
}

export function defineSuite(
  name: string,
  build: (b: SuiteBuilder) => void,
): TestSuite {
  const suite: TestSuite = { name, tests: [] };
  const builder: SuiteBuilder = {
    test: (n, fn, opts) => suite.tests.push({ name: n, fn, ...opts }),
    skip: (n, fn) => suite.tests.push({ name: n, fn, skip: true }),
    only: (n, fn) => suite.tests.push({ name: n, fn, only: true }),
    beforeAll: (fn) => (suite.beforeAll = fn),
    afterAll: (fn) => (suite.afterAll = fn),
    beforeEach: (fn) => (suite.beforeEach = fn),
    afterEach: (fn) => (suite.afterEach = fn),
  };
  build(builder);
  return suite;
}

export interface SuiteReport {
  suite: string;
  passed: number;
  failed: number;
  skipped: number;
  durationMs: number;
  failures: Array<{ test: string; error: string }>;
}

export async function runSuite(suite: TestSuite): Promise<SuiteReport> {
  const report: SuiteReport = {
    suite: suite.name,
    passed: 0,
    failed: 0,
    skipped: 0,
    durationMs: 0,
    failures: [],
  };
  const start = Date.now();
  const onlyTests = suite.tests.filter((t) => t.only);
  const tests = onlyTests.length ? onlyTests : suite.tests;

  await suite.beforeAll?.();
  for (const t of tests) {
    if (t.skip) {
      report.skipped++;
      continue;
    }
    try {
      await suite.beforeEach?.();
      await t.fn();
      await suite.afterEach?.();
      report.passed++;
    } catch (err) {
      report.failed++;
      report.failures.push({
        test: t.name,
        error: err instanceof Error ? err.stack ?? err.message : String(err),
      });
    }
  }
  await suite.afterAll?.();
  report.durationMs = Date.now() - start;
  return report;
}

export async function runAll(suites: TestSuite[]): Promise<SuiteReport[]> {
  const reports: SuiteReport[] = [];
  for (const s of suites) reports.push(await runSuite(s));
  return reports;
}
