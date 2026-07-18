/**
 * CapabilityRuntime — the single entrypoint of the Learning OS.
 *
 * Every capability enters here (register). Every feature launches,
 * resumes, discovers, recommends, and orchestrates through here.
 * Nothing outside knows about specific capabilities; nothing inside
 * knows about specific features.
 *
 * Additive: this runtime is dormant until adapters (Phase 2) register.
 */

import type {
  CapabilityDeclaration,
  CapabilityRuntimeHooks,
  DiscoveryContext,
  DiscoveryEntry,
  LaunchContext,
  LaunchRequest,
  LaunchResult,
  LearningSession,
  RecommendationContext,
  RegisteredCapability,
  RuntimeRecommendation,
  SessionId,
  UserId,
} from "./types";
import { emit } from "./telemetry";
import { sessions } from "./session";
import { graph } from "./graph";

const CAPS = new Map<string, RegisteredCapability>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

function validate(d: CapabilityDeclaration): void {
  if (!/^[a-z][a-z0-9-]*$/.test(d.id)) {
    throw new Error(`[learning-os] Invalid capability id "${d.id}"`);
  }
  if (!d.ownerSurface) throw new Error(`[learning-os] "${d.id}" missing ownerSurface`);
  if (d.supportsSearch && d.searchKeywords.length === 0) {
    throw new Error(`[learning-os] "${d.id}" opts into search with no keywords`);
  }
}

function flagEnabled(flag: string): boolean {
  // Runtime is opt-in per flag. Adapters (Phase 2) may declare flags;
  // until enabled, capabilities register but are hidden from discovery
  // and recommendations. Never throws.
  try {
    if (typeof window === "undefined") return false;
    const raw = window.localStorage?.getItem(`learning-os:flag:${flag}`);
    return raw === "1" || raw === "true";
  } catch {
    return false;
  }
}

function isCapabilityEnabled(cap: RegisteredCapability): boolean {
  const flags = cap.declaration.featureFlags;
  if (!flags || flags.length === 0) return true;
  return flags.every(flagEnabled);
}

export const runtime = {
  // ---- registration ----
  register(declaration: CapabilityDeclaration, hooks: CapabilityRuntimeHooks) {
    validate(declaration);
    if (CAPS.has(declaration.id)) {
      throw new Error(`[learning-os] Duplicate capability "${declaration.id}"`);
    }
    CAPS.set(declaration.id, { declaration, hooks });
    graph.upsertNode({ id: `cap:${declaration.id}`, kind: "capability", label: declaration.name });
    emit({ name: "capability.registered", capabilityId: declaration.id, at: new Date().toISOString() });
    notify();
  },

  unregister(id: string) {
    CAPS.delete(id);
    notify();
  },

  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  get(id: string): RegisteredCapability | undefined {
    return CAPS.get(id);
  },

  list(): RegisteredCapability[] {
    return Array.from(CAPS.values());
  },

  listEnabled(): RegisteredCapability[] {
    return this.list().filter(isCapabilityEnabled);
  },

  // ---- launch / resume ----
  async launch(req: LaunchRequest | string, userId?: UserId): Promise<LaunchResult> {
    const request: LaunchRequest = typeof req === "string" ? { capability: req } : req;
    const cap = CAPS.get(request.capability);
    if (!cap) return { ok: false, reason: `Unknown capability: ${request.capability}` };
    if (!isCapabilityEnabled(cap)) {
      return { ok: false, reason: `Capability "${request.capability}" is disabled by feature flag` };
    }

    const uid = userId ?? "anonymous";
    const session = sessions.start({
      userId: uid,
      capabilityId: request.capability,
      context: request.context ?? {},
    });

    emit({
      name: "capability.launched",
      capabilityId: request.capability,
      sessionId: session.id,
      userId: uid,
      correlationId: request.correlationId,
      at: new Date().toISOString(),
      payload: { surface: request.surface },
    });

    const result = await cap.hooks.launch(request, session);
    return { ...result, sessionId: session.id };
  },

  async resume(sessionId: SessionId): Promise<LaunchResult> {
    const session = sessions.get(sessionId);
    if (!session) return { ok: false, reason: "Unknown session" };
    const cap = CAPS.get(session.capabilityId);
    if (!cap) return { ok: false, reason: "Capability no longer registered" };
    sessions.markResuming(sessionId);
    emit({
      name: "capability.resumed",
      capabilityId: session.capabilityId,
      sessionId,
      userId: session.userId,
      at: new Date().toISOString(),
    });
    if (cap.hooks.resume) return cap.hooks.resume(session);
    return cap.hooks.launch({ capability: session.capabilityId, context: session.context }, session);
  },

  // ---- discovery / recommendation ----
  async discover(ctx: DiscoveryContext): Promise<DiscoveryEntry[]> {
    const out: DiscoveryEntry[] = [];
    for (const cap of this.listEnabled()) {
      if (!cap.hooks.discover) continue;
      const entries = await cap.hooks.discover(ctx);
      out.push(...entries);
    }
    // Continue lane merged from session state — capability-agnostic.
    for (const s of sessions.listResumable(ctx.userId)) {
      const cap = CAPS.get(s.capabilityId);
      if (!cap || !isCapabilityEnabled(cap)) continue;
      out.push({
        lane: "continue",
        capabilityId: s.capabilityId,
        headline: cap.declaration.name,
        reason: "Resume where you left off",
        priority: 0.9,
        context: s.context,
      });
    }
    return out.sort((a, b) => b.priority - a.priority);
  },

  async recommend(ctx: RecommendationContext): Promise<RuntimeRecommendation[]> {
    const out: RuntimeRecommendation[] = [];
    for (const cap of this.listEnabled()) {
      if (!cap.declaration.supportsRecommendations) continue;
      if (cap.hooks.recommend) {
        const recs = await cap.hooks.recommend(ctx);
        out.push(...recs);
        continue;
      }
      // Fallback: derive from declared signals.
      const s = cap.declaration.signals;
      const mastered = new Set(ctx.masteredCapabilities ?? []);
      if (s.prerequisites.some((p) => !mastered.has(p))) continue;
      if (ctx.availableMinutes && s.estimatedMinutes > ctx.availableMinutes) continue;
      let score = s.examRelevance * 0.5 + s.revisionValue * 0.3;
      if (ctx.emphasise === "revise") score += s.revisionValue * 0.4;
      score -= (s.difficulty - 3) * 0.02;
      out.push({
        capabilityId: cap.declaration.id,
        score,
        reason: `${s.estimatedMinutes} min · difficulty ${s.difficulty}/5`,
      });
    }
    return out.sort((a, b) => b.score - a.score);
  },

  // ---- context helpers ----
  buildLaunchContext(partial: Partial<LaunchContext>): LaunchContext {
    return { ...partial };
  },
};

/** Test-only reset. */
export function __resetRuntime() {
  CAPS.clear();
  listeners.clear();
}
