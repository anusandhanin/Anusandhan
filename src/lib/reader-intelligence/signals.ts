/**
 * Reader Intelligence — session signals.
 *
 * Additive, non-blocking. Captures reading behavior signals per chapter
 * and persists them to localStorage. Never mutates existing systems.
 * Values are advisory inputs for recommendations & session summaries.
 */

export type ReaderSignals = {
  chapter: string;
  openedAt: number;
  lastSeenAt: number;
  activeSeconds: number;
  maxScrollPct: number;
  sectionsSeen: string[];           // heading ids/text encountered
  sectionsRepeated: Record<string, number>; // heading → visit count
  wordsSeen: number;                 // approx tokens in visible sections
  actions: {
    highlights: number;
    notes: number;
    flashcards: number;
    quizzes: number;
    ramanAsks: number;
  };
  visits: number;
};

const KEY = "anusandhan.reader.signals.v1";

function empty(chapter: string): ReaderSignals {
  return {
    chapter,
    openedAt: Date.now(),
    lastSeenAt: Date.now(),
    activeSeconds: 0,
    maxScrollPct: 0,
    sectionsSeen: [],
    sectionsRepeated: {},
    wordsSeen: 0,
    actions: { highlights: 0, notes: 0, flashcards: 0, quizzes: 0, ramanAsks: 0 },
    visits: 0,
  };
}

export function loadSignals(chapter: string): ReaderSignals {
  if (typeof window === "undefined") return empty(chapter);
  try {
    const raw = window.localStorage.getItem(`${KEY}:${chapter}`);
    if (!raw) return empty(chapter);
    return { ...empty(chapter), ...(JSON.parse(raw) as Partial<ReaderSignals>) };
  } catch { return empty(chapter); }
}

export function saveSignals(next: ReaderSignals) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${KEY}:${next.chapter}`, JSON.stringify(next));
  } catch { /* ignore */ }
}

export function bumpAction(
  chapter: string, key: keyof ReaderSignals["actions"],
) {
  const s = loadSignals(chapter);
  s.actions[key] += 1;
  s.lastSeenAt = Date.now();
  saveSignals(s);
}

export function markSection(chapter: string, section: string, approxWords = 0) {
  if (!section) return;
  const s = loadSignals(chapter);
  if (!s.sectionsSeen.includes(section)) {
    s.sectionsSeen.push(section);
    s.wordsSeen += approxWords;
  } else {
    s.sectionsRepeated[section] = (s.sectionsRepeated[section] ?? 1) + 1;
  }
  s.lastSeenAt = Date.now();
  saveSignals(s);
}

export function summarize(s: ReaderSignals) {
  const minutes = Math.round(s.activeSeconds / 60);
  const wpm = s.activeSeconds > 30
    ? Math.round((s.wordsSeen * 60) / Math.max(1, s.activeSeconds))
    : null;
  const understanding = Math.min(
    100,
    Math.round(
      s.maxScrollPct * 55 +
      Math.min(20, s.sectionsSeen.length * 2) +
      Math.min(25, (s.actions.highlights + s.actions.notes * 2 + s.actions.flashcards * 2 + s.actions.quizzes * 3)),
    ),
  );
  return { minutes, wpm, understanding };
}
