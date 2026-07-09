import type { FeatureFlag } from "../types";

export class FeatureFlagStore {
  private flags = new Map<string, FeatureFlag>();
  set(flag: FeatureFlag) { this.flags.set(flag.key, flag); }
  get(key: string) { return this.flags.get(key); }
  list() { return [...this.flags.values()]; }
  rollout(key: string, rollout: FeatureFlag["rollout"]) {
    const f = this.flags.get(key); if (!f) return;
    f.rollout = { ...f.rollout, ...rollout };
  }
  disable(key: string) { const f = this.flags.get(key); if (f) f.enabled = false; }
  evaluate(key: string, ctx: { userId?: string; org?: string; region?: string; beta?: boolean }) {
    const f = this.flags.get(key); if (!f || !f.enabled) return false;
    const r = f.rollout;
    if (!r) return true;
    if (r.userGroups?.length && ctx.userId && r.userGroups.includes(ctx.userId)) return true;
    if (r.organizations?.length && ctx.org && r.organizations.includes(ctx.org)) return true;
    if (r.regions?.length && ctx.region && r.regions.includes(ctx.region)) return true;
    if (r.betaUsers?.length && ctx.userId && r.betaUsers.includes(ctx.userId)) return true;
    if (typeof r.percent === "number") {
      const seed = hash(`${key}:${ctx.userId ?? ""}`);
      return (seed % 100) < r.percent;
    }
    return true;
  }
}
function hash(s: string) { let h = 2166136261; for (let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);} return h>>>0; }
