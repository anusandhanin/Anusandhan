// Raman unified context — aggregates everything Raman "already knows"
// so any surface inside the workspace can render personalized content
// without re-fetching the same slices.
import { useMemo } from "react";
import { useSelectedExam } from "@/lib/exam-context";
import { useStudentIntelligence } from "@/lib/student-intelligence";
import { getLastChapter, type LastChapter } from "@/lib/classroom-context";

export type RamanContextSnapshot = {
  exam: ReturnType<typeof useSelectedExam>["data"] | null;
  chapter: LastChapter | null;
  si: ReturnType<typeof useStudentIntelligence>["data"] | null;
  loading: boolean;
};

export function useRamanContext(): RamanContextSnapshot {
  const exam = useSelectedExam();
  const si = useStudentIntelligence();
  const chapter = useMemo(() => {
    try { return getLastChapter(); } catch { return null; }
  }, []);
  return {
    exam: exam.data ?? null,
    chapter,
    si: si.data ?? null,
    loading: exam.isLoading || si.isLoading,
  };
}
