/**
 * Raman Quest — Weekly Mega Quest themes.
 *
 * Data-only: rotate a themed multi-chapter quest per ISO week.
 */
export type MegaTheme = {
  id: string;
  title: string;
  subtitle: string;
  chapters: string[];
};

const THEMES: MegaTheme[] = [
  { id: "constitution-week", title: "Constitution Week",    subtitle: "Fundamental rights, DPSPs, and structure of government.", chapters: ["Fundamental Rights", "DPSP", "Union Executive"] },
  { id: "environment",       title: "Environment Challenge", subtitle: "Ecosystems, biodiversity, and climate action.",           chapters: ["Ecosystems", "Biodiversity", "Climate Change"] },
  { id: "biology-expedition",title: "Biology Expedition",    subtitle: "Cells, genetics, and human physiology.",                  chapters: ["Cell Biology", "Genetics", "Human Physiology"] },
  { id: "engineering-run",   title: "Engineering Marathon",  subtitle: "Mechanics, thermodynamics, and circuits.",                chapters: ["Mechanics", "Thermodynamics", "Circuits"] },
  { id: "current-affairs",   title: "Current Affairs Sprint",subtitle: "This month's most-tested developments.",                   chapters: ["National", "International", "Economy"] },
];

export function megaThemeForWeek(now: Date = new Date()): MegaTheme {
  const start = new Date(now.getFullYear(), 0, 1);
  const week = Math.floor((now.getTime() - start.getTime()) / (7 * 24 * 60 * 60 * 1000));
  return THEMES[week % THEMES.length];
}

export const MEGA_THEMES = THEMES;
