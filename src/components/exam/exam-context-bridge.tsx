// ExamContextBridge — mounts once inside the authenticated layout and
// keeps every AI feature aware of the learner's full Student Intelligence
// Layer (exam profile + performance + mastery + revision queue + top
// recommendations). One place, one contract — every AI generator call
// automatically inherits this rich, live mentor memory.

import { useEffect, useMemo } from "react";
import { useExamProfile, buildRichExamPromptContext } from "@/lib/exam-context";
import { setAmbientExamContext } from "@/lib/ai.functions";
import { useStudentIntelligence, buildStudentIntelligencePromptBlock } from "@/lib/student-intelligence";

export function ExamContextBridge() {
  const { data: profile } = useExamProfile();
  const { data: si } = useStudentIntelligence();

  const block = useMemo(() => {
    const base = buildRichExamPromptContext(profile);
    const sil = buildStudentIntelligencePromptBlock(si);
    if (!base && !sil) return null;
    return [base, sil].filter(Boolean).join("\n\n");
  }, [profile, si]);

  useEffect(() => {
    setAmbientExamContext(block);
    return () => setAmbientExamContext(null);
  }, [block]);

  return null;
}
