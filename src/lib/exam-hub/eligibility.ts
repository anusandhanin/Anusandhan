// Rule-based eligibility engine. Pure functions — no DB.
// Given a lightweight student profile and an exam's eligibility text /
// age string, derives a per-rule pass/fail with human explanation.
// Text parsing is heuristic — good enough to give an actionable answer
// until structured `exam_eligibility_rules` rows are seeded.

import type { ExamInfo } from "@/lib/exam-catalog";

export type StudentProfile = {
  age?: number;
  qualification?: "class-10" | "class-12" | "graduate" | "postgrad";
  stream?: "science-pcm" | "science-pcb" | "commerce" | "arts" | "engineering" | "other";
  category?: "general" | "obc" | "sc" | "st" | "ews" | "pwd";
  gender?: "male" | "female" | "other";
  attempts?: number;
};

export type EligibilityRule = {
  id: string;
  label: string;
  status: "pass" | "fail" | "unknown";
  detail: string;
};

export type EligibilityResult = {
  overall: "eligible" | "not-eligible" | "partial" | "unknown";
  rules: EligibilityRule[];
  summary: string;
};

const RANK: Record<NonNullable<StudentProfile["qualification"]>, number> = {
  "class-10": 0, "class-12": 1, graduate: 2, postgrad: 3,
};

function parseAgeRange(text: string): { min?: number; max?: number } {
  const m = text.match(/(\d{2})\s*[–-]\s*(\d{2})/);
  if (m) return { min: Number(m[1]), max: Number(m[2]) };
  const minM = text.match(/(\d{2})\s*years?\s*minimum/i);
  const maxM = text.match(/(\d{2})\s*years?\s*maximum/i);
  return { min: minM ? Number(minM[1]) : undefined, max: maxM ? Number(maxM[1]) : undefined };
}

function requiredQualification(text: string): NonNullable<StudentProfile["qualification"]> | undefined {
  const t = text.toLowerCase();
  if (t.includes("postgrad") || t.includes("master")) return "postgrad";
  if (t.includes("bachelor") || t.includes("graduate") || t.includes("degree")) return "graduate";
  if (t.includes("class 12") || t.includes("12th") || t.includes("+2")) return "class-12";
  if (t.includes("class 10")) return "class-10";
  return undefined;
}

function requiredStream(text: string): StudentProfile["stream"] | undefined {
  const t = text.toLowerCase();
  if (t.includes("pcm")) return "science-pcm";
  if (t.includes("pcb") || t.includes("physics, chemistry, biology")) return "science-pcb";
  if (t.includes("engineering") || t.includes("b.tech") || t.includes("b.e.")) return "engineering";
  return undefined;
}

export function evaluateEligibility(exam: ExamInfo, profile: StudentProfile): EligibilityResult {
  const rules: EligibilityRule[] = [];

  // Age
  const { min, max } = parseAgeRange(exam.ageLimit);
  if (min !== undefined || max !== undefined) {
    if (profile.age === undefined) {
      rules.push({ id: "age", label: "Age", status: "unknown", detail: `Requires ${min ?? "?"}–${max ?? "?"} years. Add your age to check.` });
    } else {
      const okMin = min === undefined || profile.age >= min;
      const okMax = max === undefined || profile.age <= max;
      rules.push({
        id: "age",
        label: "Age",
        status: okMin && okMax ? "pass" : "fail",
        detail: okMin && okMax
          ? `You are ${profile.age} — within ${min ?? 0}–${max ?? "∞"}.`
          : `Range is ${min ?? 0}–${max ?? "∞"} years; you are ${profile.age}.`,
      });
    }
  }

  // Qualification
  const needQ = requiredQualification(exam.eligibility);
  if (needQ) {
    if (!profile.qualification) {
      rules.push({ id: "qualification", label: "Qualification", status: "unknown", detail: `Requires ${needQ.replace("-", " ")} or above.` });
    } else {
      const ok = RANK[profile.qualification] >= RANK[needQ];
      rules.push({
        id: "qualification",
        label: "Qualification",
        status: ok ? "pass" : "fail",
        detail: ok ? `Your ${profile.qualification.replace("-", " ")} meets the requirement.` : `Needs ${needQ.replace("-", " ")} or above.`,
      });
    }
  }

  // Stream
  const needStream = requiredStream(exam.eligibility);
  if (needStream) {
    if (!profile.stream) {
      rules.push({ id: "stream", label: "Stream", status: "unknown", detail: `Requires ${needStream}.` });
    } else {
      const ok = profile.stream === needStream || (needStream === "science-pcm" && profile.stream === "engineering");
      rules.push({
        id: "stream",
        label: "Stream",
        status: ok ? "pass" : "fail",
        detail: ok ? `${profile.stream} qualifies.` : `Requires ${needStream}; you selected ${profile.stream}.`,
      });
    }
  }

  // Category note (informational)
  if (profile.category && profile.category !== "general" && /relax/i.test(exam.ageLimit)) {
    rules.push({
      id: "relaxation",
      label: "Age relaxation",
      status: "pass",
      detail: `${profile.category.toUpperCase()} candidates get statutory age relaxation for this exam.`,
    });
  }

  const fails = rules.filter((r) => r.status === "fail").length;
  const unknowns = rules.filter((r) => r.status === "unknown").length;

  const overall: EligibilityResult["overall"] =
    rules.length === 0 ? "unknown"
    : fails > 0 ? "not-eligible"
    : unknowns > 0 ? "partial"
    : "eligible";

  const summary =
    overall === "eligible" ? "You appear eligible — proceed with confidence."
    : overall === "not-eligible" ? `You currently fail ${fails} rule${fails === 1 ? "" : "s"}. Consider alternatives.`
    : overall === "partial" ? "Fill in the remaining fields for a definitive check."
    : "Not enough structured criteria — refer to the official notification.";

  return { overall, rules, summary };
}
