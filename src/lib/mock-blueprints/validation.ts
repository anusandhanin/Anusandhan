// Deterministic Blueprint Validation Engine
// Pure, side-effect-free. Safe to run on server or client.

export type Severity = "low" | "medium" | "high" | "critical";
export type Status = "pass" | "warning" | "fail";

export interface ValidationResult {
  id: string;
  category: string;
  status: Status;
  score: number; // 0-100
  severity: Severity;
  title: string;
  message: string;
  evidence: string[];
  recommendation: string;
  autoFixAvailable: boolean;
  autoFixAction?: string;
}

export interface RamanDecision {
  id: string;
  category: string;
  priority: "low" | "medium" | "high";
  title: string;
  explanation: string;
  evidence: string[];
  confidence: number; // 0-100
  recommendation?: string;
}

export interface BlueprintSchema {
  name?: string;
  exam_id?: string;
  duration_minutes?: number;
  total_questions?: number;
  total_marks?: number;
  negative_marking?: number;
  language?: string;
  mode?: string;
  sections?: Array<{
    id?: string;
    name: string;
    questions: number;
    marks?: number;
    duration_minutes?: number;
    subject?: string;
  }>;
  difficulty_distribution?: { easy?: number; medium?: number; hard?: number; expert?: number };
  question_type_distribution?: Record<string, number>;
  cognitive_distribution?: Partial<
    Record<"remember" | "understand" | "apply" | "analyze" | "evaluate" | "create", number>
  >;
  pyq_distribution?: { official?: number; memory?: number; ai?: number };
  subject_distribution?: Record<string, number>;
  topic_distribution?: Record<string, number>;
  mandatory_topics?: string[];
  excluded_topics?: string[];
  weak_topics_priority?: number;
  strong_topics_limit?: number;
  goal?: string;
  predictions?: {
    expected_score?: number;
    expected_accuracy?: number;
    expected_time?: number;
    expected_percentile?: number;
    readiness_score?: number;
  };
}

export interface ExamPattern {
  exam_id: string;
  total_questions: number;
  total_marks: number;
  duration_minutes: number;
  allowed_question_types: string[];
  negative_marking?: number;
  min_sections?: number;
  language_options?: string[];
}

export interface AvailabilityStats {
  totalQuestions: number;
  byDifficulty: Partial<Record<"easy" | "medium" | "hard" | "expert", number>>;
  byTopic?: Record<string, number>;
}

export interface ValidationContext {
  pattern?: ExamPattern;
  availability?: AvailabilityStats;
  knownTopics?: string[]; // topics present in Knowledge Graph
  weakTopics?: string[];
  strongTopics?: string[];
}

export interface AggregatedValidation {
  results: ValidationResult[];
  decisions: RamanDecision[];
  validationScore: number;
  qualityScore: number;
  readinessScore: number;
  confidence: number;
  risk: Severity;
  counts: { pass: number; warning: number; fail: number };
  readyToGenerate: boolean;
  blockingIds: string[];
}

// ---------- helpers ----------

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const sum = (xs: Array<number | undefined>) => xs.reduce<number>((a, b) => a + (b ?? 0), 0);

const pass = (r: Omit<ValidationResult, "status" | "severity">): ValidationResult => ({
  ...r,
  status: "pass",
  severity: "low",
});
const warn = (
  r: Omit<ValidationResult, "status" | "severity">,
  severity: Severity = "medium",
): ValidationResult => ({ ...r, status: "warning", severity });
const fail = (
  r: Omit<ValidationResult, "status" | "severity">,
  severity: Severity = "high",
): ValidationResult => ({ ...r, status: "fail", severity });

// ---------- individual validators ----------

function validateSchema(bp: BlueprintSchema): ValidationResult {
  const missing: string[] = [];
  if (!bp.exam_id) missing.push("exam_id");
  if (!bp.total_questions) missing.push("total_questions");
  if (!bp.total_marks) missing.push("total_marks");
  if (!bp.duration_minutes) missing.push("duration_minutes");
  if (!bp.sections?.length) missing.push("sections");
  if (missing.length) {
    return fail(
      {
        id: "schema.required",
        category: "schema",
        score: 0,
        title: "Blueprint schema incomplete",
        message: `Missing required fields: ${missing.join(", ")}`,
        evidence: missing,
        recommendation: "Complete the required fields before generation.",
        autoFixAvailable: false,
      },
      "critical",
    );
  }
  return pass({
    id: "schema.required",
    category: "schema",
    score: 100,
    title: "Schema complete",
    message: "All required blueprint fields are present.",
    evidence: [],
    recommendation: "",
    autoFixAvailable: false,
  });
}

function validateExamPattern(bp: BlueprintSchema, ctx: ValidationContext): ValidationResult {
  const p = ctx.pattern;
  if (!p) {
    return warn(
      {
        id: "pattern.missing",
        category: "exam-pattern",
        score: 60,
        title: "No official pattern loaded",
        message: "Pattern validation skipped — exam pattern not provided.",
        evidence: [],
        recommendation: "Attach the official exam pattern to enable strict validation.",
        autoFixAvailable: false,
      },
      "low",
    );
  }
  const issues: string[] = [];
  if (bp.total_questions !== p.total_questions)
    issues.push(`Questions ${bp.total_questions} ≠ official ${p.total_questions}`);
  if (bp.total_marks !== p.total_marks)
    issues.push(`Marks ${bp.total_marks} ≠ official ${p.total_marks}`);
  if (bp.duration_minutes !== p.duration_minutes)
    issues.push(`Duration ${bp.duration_minutes}m ≠ official ${p.duration_minutes}m`);
  const badTypes = Object.keys(bp.question_type_distribution ?? {}).filter(
    (t) => !p.allowed_question_types.includes(t),
  );
  if (badTypes.length) issues.push(`Disallowed question types: ${badTypes.join(", ")}`);

  if (!issues.length) {
    return pass({
      id: "pattern.match",
      category: "exam-pattern",
      score: 100,
      title: "Matches official pattern",
      message: "Blueprint aligns with the official exam pattern.",
      evidence: [],
      recommendation: "",
      autoFixAvailable: false,
    });
  }
  return fail(
    {
      id: "pattern.match",
      category: "exam-pattern",
      score: Math.max(0, 100 - issues.length * 25),
      title: "Deviates from official pattern",
      message: issues.join("; "),
      evidence: issues,
      recommendation: "Auto-fix to match official totals and allowed types.",
      autoFixAvailable: true,
      autoFixAction: "align_to_pattern",
    },
    issues.length > 2 ? "critical" : "high",
  );
}

function validateDistribution(
  bp: BlueprintSchema,
  key: "difficulty_distribution" | "question_type_distribution" | "cognitive_distribution",
  label: string,
): ValidationResult {
  const dist = (bp[key] ?? {}) as Record<string, number>;
  const total = sum(Object.values(dist));
  if (total === 0) {
    return warn(
      {
        id: `dist.${key}`,
        category: "distribution",
        score: 40,
        title: `${label} not configured`,
        message: `No ${label.toLowerCase()} distribution set.`,
        evidence: [],
        recommendation: `Define a ${label.toLowerCase()} mix for balanced coverage.`,
        autoFixAvailable: true,
        autoFixAction: `default_${key}`,
      },
      "medium",
    );
  }
  const drift = Math.abs(100 - total);
  if (drift > 2) {
    return fail(
      {
        id: `dist.${key}`,
        category: "distribution",
        score: clamp(100 - drift * 2),
        title: `${label} totals ${total}%`,
        message: `${label} distribution must sum to 100% (currently ${total}%).`,
        evidence: Object.entries(dist).map(([k, v]) => `${k}: ${v}%`),
        recommendation: `Rebalance ${label.toLowerCase()} to total 100%.`,
        autoFixAvailable: true,
        autoFixAction: `normalize_${key}`,
      },
      drift > 15 ? "high" : "medium",
    );
  }
  return pass({
    id: `dist.${key}`,
    category: "distribution",
    score: 100,
    title: `${label} balanced`,
    message: `${label} distribution sums to ${total}%.`,
    evidence: [],
    recommendation: "",
    autoFixAvailable: false,
  });
}

function validateSections(bp: BlueprintSchema): ValidationResult {
  const secs = bp.sections ?? [];
  if (!secs.length) {
    return fail(
      {
        id: "sections.missing",
        category: "sections",
        score: 0,
        title: "No sections defined",
        message: "Blueprint must contain at least one section.",
        evidence: [],
        recommendation: "Add sections aligned with the exam pattern.",
        autoFixAvailable: false,
      },
      "critical",
    );
  }
  const qSum = sum(secs.map((s) => s.questions));
  if (bp.total_questions && qSum !== bp.total_questions) {
    return fail(
      {
        id: "sections.totals",
        category: "sections",
        score: 50,
        title: "Section totals mismatch",
        message: `Section questions sum to ${qSum}, blueprint expects ${bp.total_questions}.`,
        evidence: secs.map((s) => `${s.name}: ${s.questions}`),
        recommendation: "Rebalance section counts to match the total.",
        autoFixAvailable: true,
        autoFixAction: "rebalance_sections",
      },
      "high",
    );
  }
  return pass({
    id: "sections.totals",
    category: "sections",
    score: 100,
    title: "Sections consistent",
    message: `All ${secs.length} sections total ${qSum} questions.`,
    evidence: [],
    recommendation: "",
    autoFixAvailable: false,
  });
}

function validateTime(bp: BlueprintSchema): ValidationResult {
  if (!bp.total_questions || !bp.duration_minutes) {
    return warn(
      {
        id: "time.feasibility",
        category: "time",
        score: 50,
        title: "Time feasibility unknown",
        message: "Provide total questions and duration to evaluate pacing.",
        evidence: [],
        recommendation: "Set total questions and duration.",
        autoFixAvailable: false,
      },
      "low",
    );
  }
  const secsPerQ = (bp.duration_minutes * 60) / bp.total_questions;
  if (secsPerQ < 30) {
    return fail(
      {
        id: "time.feasibility",
        category: "time",
        score: clamp(secsPerQ * 2),
        title: "Unrealistic pace",
        message: `Only ${secsPerQ.toFixed(1)}s per question — extremely aggressive.`,
        evidence: [`${bp.total_questions} questions in ${bp.duration_minutes}m`],
        recommendation: "Extend duration or reduce question count.",
        autoFixAvailable: true,
        autoFixAction: "expand_duration",
      },
      "high",
    );
  }
  if (secsPerQ > 240) {
    return warn(
      {
        id: "time.feasibility",
        category: "time",
        score: 70,
        title: "Very relaxed pace",
        message: `${secsPerQ.toFixed(1)}s per question — students may lose focus.`,
        evidence: [],
        recommendation: "Consider tightening the duration.",
        autoFixAvailable: true,
        autoFixAction: "tighten_duration",
      },
      "low",
    );
  }
  return pass({
    id: "time.feasibility",
    category: "time",
    score: 100,
    title: "Pacing looks realistic",
    message: `≈ ${secsPerQ.toFixed(0)}s per question.`,
    evidence: [],
    recommendation: "",
    autoFixAvailable: false,
  });
}

function validateAvailability(bp: BlueprintSchema, ctx: ValidationContext): ValidationResult {
  const a = ctx.availability;
  if (!a) {
    return warn(
      {
        id: "availability.unknown",
        category: "availability",
        score: 60,
        title: "Question availability unknown",
        message: "No question bank statistics supplied.",
        evidence: [],
        recommendation: "Attach availability stats to gate generation on real supply.",
        autoFixAvailable: false,
      },
      "low",
    );
  }
  if (bp.total_questions && a.totalQuestions < bp.total_questions * 3) {
    return fail(
      {
        id: "availability.shortage",
        category: "availability",
        score: clamp((a.totalQuestions / (bp.total_questions * 3)) * 100),
        title: "Insufficient question pool",
        message: `Only ${a.totalQuestions} candidates for ${bp.total_questions} slots (need ≥ 3x).`,
        evidence: [`pool=${a.totalQuestions}`, `required=${bp.total_questions * 3}`],
        recommendation: "Broaden topics, allow AI generation, or reduce total questions.",
        autoFixAvailable: true,
        autoFixAction: "enable_ai_fill",
      },
      "high",
    );
  }
  return pass({
    id: "availability.ok",
    category: "availability",
    score: 100,
    title: "Sufficient question pool",
    message: `${a.totalQuestions} candidates available.`,
    evidence: [],
    recommendation: "",
    autoFixAvailable: false,
  });
}

function validateKnowledgeGraph(bp: BlueprintSchema, ctx: ValidationContext): ValidationResult {
  const topics = Object.keys(bp.topic_distribution ?? {});
  const known = new Set(ctx.knownTopics ?? []);
  if (!topics.length) {
    return warn(
      {
        id: "kg.no-topics",
        category: "knowledge-graph",
        score: 55,
        title: "No topics selected",
        message: "Blueprint has no topic distribution.",
        evidence: [],
        recommendation: "Add a topic mix for meaningful coverage.",
        autoFixAvailable: false,
      },
      "medium",
    );
  }
  if (!known.size) {
    return pass({
      id: "kg.unmapped",
      category: "knowledge-graph",
      score: 80,
      title: "Knowledge Graph not attached",
      message: "Topic-to-KG mapping skipped.",
      evidence: [],
      recommendation: "",
      autoFixAvailable: false,
    });
  }
  const orphans = topics.filter((t) => !known.has(t));
  if (orphans.length) {
    return warn(
      {
        id: "kg.orphans",
        category: "knowledge-graph",
        score: clamp(100 - (orphans.length / topics.length) * 100),
        title: "Unmapped topics",
        message: `${orphans.length} topic(s) not in the Knowledge Graph.`,
        evidence: orphans,
        recommendation: "Map topics to KG concepts or remove them.",
        autoFixAvailable: true,
        autoFixAction: "drop_orphan_topics",
      },
      orphans.length > topics.length / 2 ? "high" : "medium",
    );
  }
  return pass({
    id: "kg.mapped",
    category: "knowledge-graph",
    score: 100,
    title: "Topics mapped to Knowledge Graph",
    message: `All ${topics.length} topics resolve.`,
    evidence: [],
    recommendation: "",
    autoFixAvailable: false,
  });
}

// ---------- Raman decisions ----------

function buildDecisions(bp: BlueprintSchema, ctx: ValidationContext): RamanDecision[] {
  const decisions: RamanDecision[] = [];
  const diff = bp.difficulty_distribution ?? {};
  if ((diff.hard ?? 0) + (diff.expert ?? 0) > 50) {
    decisions.push({
      id: "d.diff.hard",
      category: "difficulty",
      priority: "high",
      title: "Hard-heavy paper",
      explanation:
        "More than half of the questions target hard/expert levels to stress-test accuracy under pressure.",
      evidence: [`hard=${diff.hard ?? 0}%`, `expert=${diff.expert ?? 0}%`],
      confidence: 78,
      recommendation: "Great for stretch training; keep review buffer generous.",
    });
  }
  if ((ctx.weakTopics ?? []).length) {
    decisions.push({
      id: "d.weak.boost",
      category: "personalization",
      priority: "high",
      title: "Weak topics prioritized",
      explanation: `Raman weighted ${ctx.weakTopics!.length} weak topic(s) higher to accelerate recovery.`,
      evidence: ctx.weakTopics!.slice(0, 5),
      confidence: 82,
    });
  }
  const py = bp.pyq_distribution ?? {};
  if ((py.official ?? 0) >= 60) {
    decisions.push({
      id: "d.pyq.official",
      category: "pyq-strategy",
      priority: "medium",
      title: "Official PYQs emphasized",
      explanation: "Majority of slots use official previous-year questions for maximum exam fidelity.",
      evidence: [`official=${py.official}%`],
      confidence: 85,
    });
  }
  if (bp.goal === "speed") {
    decisions.push({
      id: "d.time.speed",
      category: "time-strategy",
      priority: "medium",
      title: "Speed-focused pacing",
      explanation: "Duration tightened relative to question count to simulate time pressure.",
      evidence: [`duration=${bp.duration_minutes}m`, `questions=${bp.total_questions}`],
      confidence: 70,
    });
  }
  return decisions;
}

// ---------- pipeline ----------

const SEV_WEIGHT: Record<Severity, number> = { low: 1, medium: 2, high: 4, critical: 8 };

export function validateBlueprint(
  bp: BlueprintSchema,
  ctx: ValidationContext = {},
): AggregatedValidation {
  const results: ValidationResult[] = [
    validateSchema(bp),
    validateSections(bp),
    validateExamPattern(bp, ctx),
    validateDistribution(bp, "difficulty_distribution", "Difficulty"),
    validateDistribution(bp, "question_type_distribution", "Question type"),
    validateDistribution(bp, "cognitive_distribution", "Cognitive"),
    validateTime(bp),
    validateAvailability(bp, ctx),
    validateKnowledgeGraph(bp, ctx),
  ];

  const counts = results.reduce(
    (acc, r) => ((acc[r.status] += 1), acc),
    { pass: 0, warning: 0, fail: 0 },
  );

  const weightedScore =
    results.reduce((acc, r) => acc + r.score * SEV_WEIGHT[r.severity], 0) /
    Math.max(1, results.reduce((acc, r) => acc + SEV_WEIGHT[r.severity], 0));
  const validationScore = clamp(Math.round(weightedScore));

  const qualityScore = clamp(
    Math.round(
      validationScore * 0.6 +
        (counts.pass / results.length) * 40 -
        counts.fail * 5,
    ),
  );

  const readinessScore = clamp(
    Math.round(
      (bp.predictions?.readiness_score ?? qualityScore) * 0.7 + qualityScore * 0.3,
    ),
  );

  const blockingIds = results.filter((r) => r.severity === "critical").map((r) => r.id);
  const readyToGenerate = blockingIds.length === 0 && counts.fail === 0;

  const risk: Severity = blockingIds.length
    ? "critical"
    : counts.fail
      ? "high"
      : counts.warning > 3
        ? "medium"
        : "low";

  const decisions = buildDecisions(bp, ctx);

  const confidence = clamp(Math.round(60 + (counts.pass / results.length) * 40 - counts.fail * 8));

  return {
    results,
    decisions,
    validationScore,
    qualityScore,
    readinessScore,
    confidence,
    risk,
    counts,
    readyToGenerate,
    blockingIds,
  };
}
