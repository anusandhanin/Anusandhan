// ExamContextBridge — mounts once inside the authenticated layout and
// keeps `ai.functions.ts` aware of the learner's currently selected exam.
// Every AI generator call then automatically inherits that context.

import { useEffect } from "react";
import { useSelectedExam, buildExamPromptContext } from "@/lib/exam-context";
import { setAmbientExamContext } from "@/lib/ai.functions";

export function ExamContextBridge() {
  const { exam } = useSelectedExam();
  useEffect(() => {
    setAmbientExamContext(buildExamPromptContext(exam));
    return () => setAmbientExamContext(null);
  }, [exam]);
  return null;
}
