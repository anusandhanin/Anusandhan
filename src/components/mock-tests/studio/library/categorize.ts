// Pure categorization + filtering helpers for the intelligent Library.
// Reads existing MockTest/MockAttempt metadata only — no new storage.

import type { MockTest, MockAttempt } from "@/lib/mock-tests";

export type LibraryCategory =
  | "full_length"
  | "subject"
  | "topic"
  | "mini"
  | "adaptive"
  | "pyq"
  | "expected"
  | "daily"
  | "custom";

export const CATEGORY_META: Record<LibraryCategory, { label: string; emptyHint: string }> = {
  full_length: { label: "Full-Length Tests", emptyHint: "No full-length simulations yet." },
  subject:     { label: "Subject Tests",     emptyHint: "No subject-scoped mocks yet." },
  topic:       { label: "Topic Tests",       emptyHint: "No topic-scoped mocks yet." },
  mini:        { label: "Mini Tests",        emptyHint: "No mini practice tests yet." },
  adaptive:    { label: "Adaptive Tests",    emptyHint: "No adaptive challenges yet." },
  pyq:         { label: "PYQ Tests",         emptyHint: "No PYQ-based mocks yet." },
  expected:    { label: "Expected Pattern",  emptyHint: "No expected-pattern mocks yet." },
  daily:       { label: "Daily Challenge",   emptyHint: "No daily challenges yet." },
  custom:      { label: "Custom Mocks",      emptyHint: "No custom mocks yet." },
};

export function categorize(t: MockTest): LibraryCategory {
  const label = `${t.sourceLabel ?? ""} ${t.title ?? ""}`.toLowerCase();
  if (label.includes("pyq") || label.includes("previous")) return "pyq";
  if (label.includes("adaptive")) return "adaptive";
  if (label.includes("expected") || label.includes("pattern")) return "expected";
  if (label.includes("daily")) return "daily";
  if (label.includes("full simulation") || label.includes("full-length") || label.includes("simulation")) return "full_length";
  if (t.mode === "exam" && t.questions.length >= 60) return "full_length";
  if (t.questions.length <= 20 || label.includes("quick")) return "mini";
  if (t.source === "subject" || t.source === "entire_subject") return "subject";
  if (t.source === "topic" || t.source === "chapter" || t.source === "multi_chapter") return "topic";
  return "custom";
}

export type TestStatus = "in_progress" | "completed" | "fresh";

export function statusFor(test: MockTest, attempts: MockAttempt[]): TestStatus {
  if (attempts.some((a) => a.testId === test.id && a.status === "in_progress")) return "in_progress";
  if (attempts.some((a) => a.testId === test.id && a.status === "submitted")) return "completed";
  return "fresh";
}

export function bestAccuracy(testId: string, attempts: MockAttempt[]): number {
  return attempts
    .filter((a) => a.testId === testId && a.status === "submitted")
    .reduce((m, a) => Math.max(m, a.accuracy || 0), 0);
}

export function searchMatches(t: MockTest, q: string): boolean {
  if (!q) return true;
  const s = q.toLowerCase();
  return (
    t.title.toLowerCase().includes(s) ||
    (t.subject || "").toLowerCase().includes(s) ||
    (t.sourceLabel || "").toLowerCase().includes(s) ||
    (t.chapters || []).some((c) => c.toLowerCase().includes(s))
  );
}

export type SmartFilterId =
  | "all"
  | "full_length"
  | "subject"
  | "topic"
  | "pyq"
  | "adaptive"
  | "completed"
  | "draft"
  | "bookmarked";

export const SMART_FILTERS: { id: SmartFilterId; label: string }[] = [
  { id: "all",         label: "All" },
  { id: "full_length", label: "Full-Length" },
  { id: "subject",     label: "Subject" },
  { id: "topic",       label: "Topic" },
  { id: "pyq",         label: "PYQ" },
  { id: "adaptive",    label: "Adaptive" },
  { id: "completed",   label: "Completed" },
  { id: "draft",       label: "Draft" },
  { id: "bookmarked",  label: "Bookmarked" },
];

export function applySmartFilter(
  tests: MockTest[],
  attempts: MockAttempt[],
  filter: SmartFilterId,
): MockTest[] {
  if (filter === "all") return tests;
  if (filter === "completed") return tests.filter((t) => statusFor(t, attempts) === "completed");
  if (filter === "draft") return tests.filter((t) => statusFor(t, attempts) === "fresh");
  if (filter === "bookmarked") return tests.filter((t) => t.pinned);
  return tests.filter((t) => categorize(t) === filter);
}
