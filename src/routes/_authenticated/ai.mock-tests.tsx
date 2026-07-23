import { createFileRoute } from "@tanstack/react-router";
import { MockTestStudio } from "@/features/mock-tests/studio-page";

export const Route = createFileRoute("/_authenticated/ai/mock-tests")({
  validateSearch: (raw: Record<string, unknown>) => ({
    ctx: typeof raw.ctx === "string" ? raw.ctx : undefined,
    mode: typeof raw.mode === "string" ? raw.mode : undefined,
    exam: typeof raw.exam === "string" ? raw.exam : undefined,
    subject: typeof raw.subject === "string" ? raw.subject : undefined,
    chapter: typeof raw.chapter === "string" ? raw.chapter : undefined,
    attempt: typeof raw.attempt === "string" ? raw.attempt : undefined,
    label: typeof raw.label === "string" ? raw.label : undefined,
    origin: typeof raw.origin === "string" ? raw.origin : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Mock Test Studio — Anusandhan" },
      { name: "description", content: "A calm, exam-grade mock test experience with palette, timer, and AI review." },
    ],
  }),
  component: MockTestStudio,
});
