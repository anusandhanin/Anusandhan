// Personalised roadmap milestone generator. Pure function — combines the
// exam syllabus with the student's weak areas and readiness to sequence
// concrete, time-boxed milestones on top of the static lifecycle stages.

export type WeakArea = { title: string; chapter?: string | null; mastery?: number | null };

export type PersonalMilestone = {
  id: string;
  title: string;
  detail: string;
  durationDays: number;
  priority: "high" | "medium" | "low";
  category: "foundation" | "practice" | "revision" | "mocks";
};

export function generatePersonalizedRoadmap(
  syllabus: string[],
  weak: WeakArea[],
  readiness: number,
): PersonalMilestone[] {
  const out: PersonalMilestone[] = [];

  // 1. High-priority weak-area rescue (up to 3)
  weak.slice(0, 3).forEach((w, i) => {
    out.push({
      id: `weak-${i}`,
      title: `Rescue: ${w.chapter ?? w.title}`,
      detail: `Mastery ${Math.round((w.mastery ?? 0) * 100)}%. Do a Learn → Practice cycle, then 20 PYQs on this topic.`,
      durationDays: 5,
      priority: "high",
      category: "foundation",
    });
  });

  // 2. Syllabus foundation (bottom half of readiness)
  if (readiness < 50) {
    syllabus.slice(0, 3).forEach((t, i) => {
      out.push({
        id: `foundation-${i}`,
        title: `Foundation: ${t}`,
        detail: "NCERT / standard-source reading + concept notes. Aim for 70% mastery before moving on.",
        durationDays: 7,
        priority: "high",
        category: "foundation",
      });
    });
  }

  // 3. PYQ + practice block (always)
  out.push({
    id: "pyq-block",
    title: "Solve 10 years of PYQs",
    detail: "Chapter-wise first, then full-paper. Log every mistake to the mistake book.",
    durationDays: 21,
    priority: readiness < 60 ? "high" : "medium",
    category: "practice",
  });

  // 4. Mock tests (only when foundation is decent)
  if (readiness >= 40) {
    out.push({
      id: "mock-sectional",
      title: "Weekly sectional mocks",
      detail: "Two sectional mocks per week; review every incorrect question same day.",
      durationDays: 28,
      priority: "medium",
      category: "mocks",
    });
  }
  if (readiness >= 60) {
    out.push({
      id: "mock-full",
      title: "Full-length simulations",
      detail: "One full-length mock per week under exam conditions. Track score trend.",
      durationDays: 28,
      priority: "high",
      category: "mocks",
    });
  }

  // 5. Revision cycles
  out.push({
    id: "revision-1",
    title: "Revision cycle 1",
    detail: "Fast pass through notes + formula sheets. Re-attempt bookmarked mistakes.",
    durationDays: 14,
    priority: readiness >= 60 ? "high" : "low",
    category: "revision",
  });
  if (readiness >= 70) {
    out.push({
      id: "revision-2",
      title: "Revision cycle 2 (compression)",
      detail: "Second pass, half the time. Only touch topics that dropped in mocks.",
      durationDays: 7,
      priority: "high",
      category: "revision",
    });
  }

  return out;
}
