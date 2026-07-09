export interface MockEvaluationResult {
  decision: "approved" | "retry" | "reject" | "escalate";
  score: number;
  reasons: string[];
}

export function createMockEvaluationProvider(
  script: MockEvaluationResult[] = [],
) {
  let i = 0;
  return {
    async evaluate(): Promise<MockEvaluationResult> {
      const next = script[i++] ?? {
        decision: "approved" as const,
        score: 1,
        reasons: ["default-pass"],
      };
      return next;
    },
    capabilities() {
      return { rules: true, llm: false, hybrid: false };
    },
  };
}
