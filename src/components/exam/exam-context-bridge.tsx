// ExamContextBridge — mounts once inside the authenticated layout and
// keeps `ai.functions.ts` aware of the learner's full Exam Profile
// plus the current adaptive recommendations. Every AI generator call
// then automatically inherits that rich, live context.

import { useEffect, useMemo } from "react";
import { useExamProfile, buildRichExamPromptContext } from "@/lib/exam-context";
import { setAmbientExamContext } from "@/lib/ai.functions";
import { useRecommendations } from "@/components/recommendations/next-actions";

export function ExamContextBridge() {
  const { data: profile } = useExamProfile();
  const { data: recs } = useRecommendations();

  const block = useMemo(() => {
    const base = buildRichExamPromptContext(profile);
    if (!base) return null;
    if (!recs || recs.length === 0) return base;
    const lines = ["", "# Current Adaptive Recommendations (top 5, ranked by impact)"];
    for (const r of recs) {
      lines.push(`- [P${r.priority}] ${r.title} — ${r.reason} (~${r.estimated_minutes}m)`);
    }
    lines.push("");
    lines.push("Guidance: When the learner asks 'what should I do next?', prefer these recommendations verbatim. When helping on a topic, weight your examples and drills toward the weak topics listed above.");
    return `${base}\n${lines.join("\n")}`;
  }, [profile, recs]);

  useEffect(() => {
    setAmbientExamContext(block);
    return () => setAmbientExamContext(null);
  }, [block]);

  return null;
}
