/**
 * Persona memory — long-term, gradually-evolving store of a learner's
 * trait estimates. In-memory today; swap for a persistence adapter later
 * without touching consumers. Older evidence decays automatically so a
 * student is never permanently locked into a profile.
 */

import {
  defaultTraits, type PersonaTraits, type NumericTrait, type CategoricalTrait,
} from "./traits";

const HALF_LIFE_DAYS = 21;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

interface PersonaSlot {
  user_id: string;
  traits: PersonaTraits;
  disabled: boolean;
  createdAt: string;
  updatedAt: string;
}

const store = new Map<string, PersonaSlot>();

function ensureSlot(user_id: string): PersonaSlot {
  let slot = store.get(user_id);
  if (!slot) {
    const now = new Date().toISOString();
    slot = { user_id, traits: defaultTraits(), disabled: false, createdAt: now, updatedAt: now };
    store.set(user_id, slot);
  }
  return slot;
}

function decayFactor(lastUpdated: string, now = Date.now()): number {
  const then = Date.parse(lastUpdated);
  if (!Number.isFinite(then)) return 1;
  const days = Math.max(0, (now - then) / MS_PER_DAY);
  return Math.pow(0.5, days / HALF_LIFE_DAYS);
}

export function getPersona(user_id: string): PersonaSlot {
  return ensureSlot(user_id);
}

export function updateNumericTrait(
  user_id: string,
  key: keyof PersonaTraits,
  observed: number,
  weight = 1,
): void {
  const slot = ensureSlot(user_id);
  const current = slot.traits[key] as NumericTrait;
  const decay = decayFactor(current.lastUpdated);
  const effectiveEvidence = current.evidenceCount * decay;
  const total = effectiveEvidence + weight;
  const value = total > 0
    ? (current.value * effectiveEvidence + observed * weight) / total
    : observed;
  const evidenceCount = Math.min(1000, effectiveEvidence + weight);
  const confidence = Math.min(1, evidenceCount / 25);
  (slot.traits[key] as NumericTrait) = {
    value,
    confidence,
    evidenceCount,
    lastUpdated: new Date().toISOString(),
  };
  slot.updatedAt = new Date().toISOString();
}

export function updateCategoricalTrait<T extends string>(
  user_id: string,
  key: keyof PersonaTraits,
  observed: T,
  weight = 1,
): void {
  const slot = ensureSlot(user_id);
  const current = slot.traits[key] as CategoricalTrait<T>;
  const decay = decayFactor(current.lastUpdated);
  const effectiveEvidence = current.evidenceCount * decay;
  const sameValue = current.value === observed;
  const newEvidence = sameValue
    ? effectiveEvidence + weight
    : Math.max(0, effectiveEvidence - weight * 0.5);
  const nextValue = sameValue || effectiveEvidence <= weight ? observed : current.value;
  const evidenceCount = Math.min(1000, newEvidence + (sameValue ? 0 : weight));
  const confidence = Math.min(1, evidenceCount / 15);
  (slot.traits[key] as CategoricalTrait<T>) = {
    value: nextValue,
    confidence,
    evidenceCount,
    lastUpdated: new Date().toISOString(),
  };
  slot.updatedAt = new Date().toISOString();
}

export function resetPersona(user_id: string): void {
  const now = new Date().toISOString();
  store.set(user_id, {
    user_id, traits: defaultTraits(), disabled: false, createdAt: now, updatedAt: now,
  });
}

export function setPersonaDisabled(user_id: string, disabled: boolean): void {
  const slot = ensureSlot(user_id);
  slot.disabled = disabled;
  slot.updatedAt = new Date().toISOString();
}

export function isPersonaDisabled(user_id: string): boolean {
  return ensureSlot(user_id).disabled;
}

export function _resetPersonaStoreForTests(): void { store.clear(); }
