// ExamContextBridge — mounts once inside the authenticated layout and
// keeps `ai.functions.ts` aware of the learner's full Exam Profile
// (exam + prefs + progress + recent activity). Every AI generator call
// then automatically inherits that rich context.

import { useEffect } from "react";
import { useExamProfile, buildRichExamPromptContext } from "@/lib/exam-context";
import { setAmbientExamContext } from "@/lib/ai.functions";

export function ExamContextBridge() {
  const { data: profile } = useExamProfile();
  useEffect(() => {
    setAmbientExamContext(buildRichExamPromptContext(profile));
    return () => setAmbientExamContext(null);
  }, [profile]);
  return null;
}
