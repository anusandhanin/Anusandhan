/**
 * Command Palette v2 — ranking helper (RC1).
 *
 * The existing `command-center` registry stays authoritative. This
 * module adds recency + frequency + context boosting on top so the
 * palette surfaces the right entries first.
 */

import type { CommandEntry } from "@/lib/command-center";

const LS_USAGE = "anusandhan.palette.usage.v1";
const LS_PINS  = "anusandhan.palette.pins.v1";

interface UsageStat { count: number; last_used: number; }
type UsageMap = Record<string, UsageStat>;

function readLS<T>(k: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try { const raw = window.localStorage.getItem(k); return raw ? (JSON.parse(raw) as T) : fallback; }
  catch { return fallback; }
}
function writeLS(k: string, v: unknown) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ }
}

export function recordCommandUse(id: string): void {
  const usage = readLS<UsageMap>(LS_USAGE, {});
  const prev = usage[id] ?? { count: 0, last_used: 0 };
  usage[id] = { count: prev.count + 1, last_used: Date.now() };
  writeLS(LS_USAGE, usage);
}

export function pinnedCommands(): string[] { return readLS<string[]>(LS_PINS, []); }
export function togglePinned(id: string): string[] {
  const cur = new Set(pinnedCommands());
  cur.has(id) ? cur.delete(id) : cur.add(id);
  const next = Array.from(cur);
  writeLS(LS_PINS, next); return next;
}

export interface RankingContext {
  query?: string;
  exam?: string;
  subject?: string;
  chapter?: string;
  recentIds?: string[];
}

const HALF_LIFE_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function recencyBoost(last: number): number {
  if (!last) return 0;
  const dt = Date.now() - last;
  return Math.pow(0.5, dt / HALF_LIFE_MS); // 1 → 0 over weeks
}

function textScore(entry: CommandEntry, q: string): number {
  if (!q) return 0;
  const hay = `${entry.label} ${entry.hint ?? ""} ${(entry.keywords ?? []).join(" ")}`.toLowerCase();
  const needle = q.toLowerCase();
  if (!hay.includes(needle)) return -Infinity;
  // prefer label-prefix and word-boundary matches
  if (entry.label.toLowerCase().startsWith(needle)) return 3;
  if (new RegExp(`\\b${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(hay)) return 2;
  return 1;
}

function contextBoost(entry: CommandEntry, ctx: RankingContext): number {
  const kw = (entry.keywords ?? []).map(s => s.toLowerCase());
  let b = 0;
  if (ctx.exam && kw.includes(ctx.exam.toLowerCase())) b += 1;
  if (ctx.subject && kw.includes(ctx.subject.toLowerCase())) b += 1;
  if (ctx.chapter && kw.includes(ctx.chapter.toLowerCase())) b += 1;
  if (ctx.recentIds?.includes(entry.id)) b += 0.5;
  return b;
}

export function rankCommands(entries: CommandEntry[], ctx: RankingContext): CommandEntry[] {
  const usage = readLS<UsageMap>(LS_USAGE, {});
  const pinned = new Set(pinnedCommands());
  const scored = entries.map(e => {
    const u = usage[e.id];
    const text = textScore(e, ctx.query ?? "");
    if (text === -Infinity) return { e, score: -Infinity };
    let score = text;
    score += (u ? Math.log1p(u.count) : 0) * 0.4;
    score += (u ? recencyBoost(u.last_used) : 0) * 1.2;
    score += contextBoost(e, ctx);
    if (pinned.has(e.id)) score += 5;
    return { e, score };
  }).filter(x => Number.isFinite(x.score));
  scored.sort((a, b) => b.score - a.score);
  return scored.map(x => x.e);
}
