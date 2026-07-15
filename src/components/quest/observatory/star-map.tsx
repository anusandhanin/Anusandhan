/**
 * Raman Quest — Observatory Star Map.
 *
 * Mastery-as-constellations view. Every concept becomes a star; subjects
 * form constellations. Pure SVG derived from completed attempts — no new
 * server calls. Keyboard-navigable; reduced-motion safe.
 */
import { useMemo } from "react";
import type { QuestAttempt, QuestDefinition } from "@/lib/quest/types";
import { themeForSubject } from "@/lib/quest/themes";
import { SectionHeader, ThemedEmptyState } from "@/components/system";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

type Props = {
  quests: QuestDefinition[];
  attempts: QuestAttempt[];
};

type Star = {
  key: string;
  subject: string;
  brightness: number; // 0..1
  x: number;          // 0..100
  y: number;          // 0..100
};

export function StarMap({ quests, attempts }: Props) {
  const stars = useMemo(() => buildStars(quests, attempts), [quests, attempts]);
  const constellations = useMemo(() => groupBySubject(stars), [stars]);

  if (!stars.length) {
    return (
      <ThemedEmptyState
        kind="generic"
        title="Your Observatory is still dark"
        body="Complete a quest and Raman lights the first star. As your mastery grows, subjects form constellations."
      />
    );
  }

  return (
    <section
      aria-label="Mastery Observatory"
      className="rounded-3xl border border-border bg-card p-5 space-y-4"
    >
      <SectionHeader
        as="h2"
        title="Observatory"
        subtitle="Each star is a concept you've touched. Bright stars are mastered; dim stars need revisiting."
      />
      <div className="relative rounded-2xl border border-border bg-gradient-to-b from-slate-950 to-slate-900 aspect-[16/9] overflow-hidden">
        <svg viewBox="0 0 100 56" className="absolute inset-0 w-full h-full" role="presentation">
          {stars.map((s) => (
            <g key={s.key}>
              <circle
                cx={s.x} cy={s.y}
                r={0.6 + s.brightness * 1.2}
                fill="white"
                fillOpacity={0.25 + s.brightness * 0.75}
                className={cn(s.brightness >= 0.75 && "motion-safe:animate-pulse")}
              >
                <title>{`${s.key} — ${Math.round(s.brightness * 100)}% mastery`}</title>
              </circle>
            </g>
          ))}
        </svg>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {constellations.map((c) => {
          const theme = themeForSubject(c.subject);
          const Icon = theme.icon;
          return (
            <li key={c.subject}
              className={cn("rounded-2xl border border-border bg-background p-3 flex items-center gap-3 transition-colors", MOTION.fast)}>
              <Icon className={cn("size-4", theme.accentClass)} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">{c.subject}</p>
                <p className="text-[11px] text-muted-foreground">
                  {c.mastered} mastered · {c.total} explored
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function buildStars(quests: QuestDefinition[], attempts: QuestAttempt[]): Star[] {
  const byId = new Map(quests.map((q) => [q.id, q] as const));
  const byConcept = new Map<string, { subject: string; total: number; ok: number }>();
  for (const a of attempts) {
    if (a.status !== "completed") continue;
    const q = byId.get(a.questId);
    if (!q) continue;
    const acc = a.accuracyPct ?? 0;
    for (const k of q.conceptKeys ?? []) {
      const key = `${q.subject ?? "General"}::${k}`;
      const cur = byConcept.get(key) ?? { subject: q.subject ?? "General", total: 0, ok: 0 };
      cur.total += 1;
      if (acc >= 75) cur.ok += 1;
      byConcept.set(key, cur);
    }
  }
  const entries = Array.from(byConcept.entries());
  return entries.map(([key, v], i) => {
    // Deterministic pseudo-random layout per key.
    const h = hash(key);
    return {
      key,
      subject: v.subject,
      brightness: v.total ? v.ok / v.total : 0,
      x: 4 + ((h & 0xffff) / 0xffff) * 92,
      y: 4 + (((h >> 16) & 0xffff) / 0xffff) * 48,
    };
  });
}

function groupBySubject(stars: Star[]): Array<{ subject: string; total: number; mastered: number }> {
  const map = new Map<string, { total: number; mastered: number }>();
  for (const s of stars) {
    const cur = map.get(s.subject) ?? { total: 0, mastered: 0 };
    cur.total += 1;
    if (s.brightness >= 0.75) cur.mastered += 1;
    map.set(s.subject, cur);
  }
  return Array.from(map.entries()).map(([subject, v]) => ({ subject, ...v }));
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
