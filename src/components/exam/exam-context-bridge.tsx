// ExamContextBridge — mounts once inside the authenticated layout and
// keeps every AI feature aware of the learner's full exam grounding.
//
// Composition order (highest priority first, so it sits at the top of the
// injected system prompt):
//   1. Primary exam snapshot from the global <ExamContextProvider>
//      (source of truth: useExamContext). This is the canonical Slice-2
//      Global AI Exam Context — every AI consumer derives from here.
//   2. Rich exam profile (syllabus/pattern/progress) via useExamProfile.
//   3. Student Intelligence Layer (mastery, revision queue, recommendations).
//
// The composed block is pushed into `setAmbientExamContext(...)` so every
// call through `@/lib/ai.functions` auto-injects it as `examContext` on the
// AI request — no per-component wiring needed and provider-independent.

import { useEffect, useMemo } from "react";
import { useExamProfile, buildRichExamPromptContext } from "@/lib/exam-context";
import { setAmbientExamContext } from "@/lib/ai.functions";
import {
  useStudentIntelligence,
  buildStudentIntelligencePromptBlock,
} from "@/lib/student-intelligence";
import { useAIExamContextBlock } from "@/lib/ai-exam-context";
import { useAppIdle } from "@/hooks/use-app-idle";

export function ExamContextBridge() {
  const idle = useAppIdle();
  const primaryBlock = useAIExamContextBlock();
  const { data: profile } = useExamProfile({ enabled: idle });
  const { data: si } = useStudentIntelligence({ enabled: idle });

  const block = useMemo(() => {
    const base = buildRichExamPromptContext(profile);
    const sil = buildStudentIntelligencePromptBlock(si);
    const parts = [primaryBlock, base, sil].filter(
      (b): b is string => Boolean(b && b.trim()),
    );
    return parts.length ? parts.join("\n\n") : null;
  }, [primaryBlock, profile, si]);

  useEffect(() => {
    setAmbientExamContext(block);
    return () => setAmbientExamContext(null);
  }, [block]);

  return null;
}
