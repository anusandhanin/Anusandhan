/**
 * Home ↔ Mock Test bridge — one-click resume of the last in-progress
 * mock test. Delegates rendering to the shared ResumeStrip so Classroom
 * and Exam Hub see the same metadata (exam, subject, chapter, progress,
 * remaining questions, remaining time, last opened).
 */

import { useEffect, useState } from "react";
import { getResumeState, type ResumeState } from "@/lib/mock-tests/orchestrator";
import { ResumeStrip } from "@/components/mock-tests/resume-strip";

export function ContinueMockTest() {
  const [resume, setResume] = useState<ResumeState | null>(null);
  useEffect(() => { setResume(getResumeState()); }, []);
  if (!resume) return null;
  return <ResumeStrip resume={resume} origin="home" />;
}
