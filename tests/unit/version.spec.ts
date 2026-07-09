import { defineSuite } from "../utils/harness";
import { assert } from "../utils/assert";
import { parseVersion, compareVersions, bump } from "@/lib/contracts";

export const versionUtilsSuite = defineSuite("unit:version", (t) => {
  t.test("parses semver", () => {
    const p = parseVersion("1.2.3");
    assert.equal(p.major, 1);
    assert.equal(p.minor, 2);
    assert.equal(p.patch, 3);
  });
  t.test("bumps correctly", () => {
    assert.equal(bump("1.2.3", "patch"), "1.2.4");
    assert.equal(bump("1.2.3", "minor"), "1.3.0");
    assert.equal(bump("1.2.3", "major"), "2.0.0");
  });
  t.test("compares versions", () => {
    assert.ok(compareVersions("1.0.0", "2.0.0") < 0);
  });
});
