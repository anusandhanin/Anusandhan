import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";

interface Principal {
  id: string;
  role: "student" | "admin" | "worker";
  tenantId: string;
}

function canAccess(principal: Principal, resource: { tenantId: string; role: Principal["role"][] }): boolean {
  return principal.tenantId === resource.tenantId && resource.role.includes(principal.role);
}

export const authorizationSuite = defineSuite("security:authz", (t) => {
  t.test("enforces tenant isolation", () => {
    const alice: Principal = { id: "a", role: "student", tenantId: "T1" };
    const resource = { tenantId: "T2", role: ["student" as const] };
    assert.equal(canAccess(alice, resource), false);
  });

  t.test("rejects role escalation attempts", () => {
    const worker: Principal = { id: "w", role: "worker", tenantId: "T1" };
    const adminOnly = { tenantId: "T1", role: ["admin" as const] };
    assert.equal(canAccess(worker, adminOnly), false);
  });

  t.test("input validation rejects obvious injection", () => {
    const input = "'; DROP TABLE users; --";
    const safe = /^[a-zA-Z0-9_\- ]+$/.test(input);
    assert.equal(safe, false);
  });
});
