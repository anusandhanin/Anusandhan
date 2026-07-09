// Global ExamContext — single source of truth for the learner's exam
// personalization across the platform. Loads once per authenticated session
// and exposes a normalized view of primary/secondary exams, category,
// history, and the recentlySwitched flag. Consumers use `useExamContext()`.
//
// Data sources (all already exist):
//   • getMyExamPreferences  → primary + secondary + history + source
//   • useExamProfile        → rich personalization profile (prefs, progress)
//   • useExams / useExamCategories → catalog lookups for category + slug
//
// This provider does NOT introduce new server functions — it composes the
// existing ones so every feature can read the current exam without wiring
// its own queries.

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyExamPreferences } from "@/lib/exam.functions";
import { useExamProfile, useExams, useExamCategories, type ExamRow, type ExamCategory } from "@/lib/exam-context";
import type { ExamProfile } from "@/lib/exam-profile.functions";

export type PrimaryExam = {
  id: string;
  name: string;
  shortName: string | null;
  slug: string | null;
  source: "official" | "custom";
};

export type SecondaryExam = {
  id: string;
  name: string;
  shortName: string | null;
  addedAt: string;
};

export type ExamHistoryEntry = {
  id: string;
  kind: "primary_set" | "secondary_added" | "removed";
  changedAt: string;
  exam: { id: string; name: string; shortName: string | null } | null;
};

export type ExamContextValue = {
  isLoading: boolean;
  hasSelection: boolean;
  currentPrimaryExam: PrimaryExam | null;
  secondaryExams: SecondaryExam[];
  examCategory: ExamCategory | null;
  examSlug: string | null;
  customExam: PrimaryExam | null;
  examHistory: ExamHistoryEntry[];
  /** True for ~5s after the primary exam id changes. */
  recentlySwitched: boolean;
  /** Full ExamProfile (prefs, progress, weak topics, streak, etc.). */
  personalizationProfile: ExamProfile | null;
  refresh: () => Promise<void>;
};

const ExamContext = createContext<ExamContextValue | null>(null);

const RECENTLY_SWITCHED_MS = 5_000;

export function ExamContextProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const fetchPrefs = useServerFn(getMyExamPreferences);

  const prefsQuery = useQuery({
    queryKey: ["exam-context", "prefs"],
    queryFn: () => fetchPrefs(),
    staleTime: 60_000,
  });

  const profileQuery = useExamProfile();
  const examsQuery = useExams();
  const categoriesQuery = useExamCategories();

  const primaryId = prefsQuery.data?.primary?.id ?? null;
  const [recentlySwitched, setRecentlySwitched] = useState(false);
  const prevPrimaryRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevPrimaryRef.current !== null && prevPrimaryRef.current !== primaryId) {
      const from = prevPrimaryRef.current;
      const to = primaryId;
      const startedAt = performance.now();
      setRecentlySwitched(true);
      const t = setTimeout(() => setRecentlySwitched(false), RECENTLY_SWITCHED_MS);

      // Reactive personalization layer: invalidate every exam-scoped cache
      // namespace so dashboards, hub, mocks, classroom, raman, notifications
      // and search all refetch with the new primary exam. Consumers must
      // include the exam id in their queryKey (see `useExamScopedKey`) or
      // subscribe to one of the namespaces below.
      EXAM_SCOPED_QUERY_NAMESPACES.forEach((ns) => {
        qc.invalidateQueries({ queryKey: [ns] });
      });

      // Lightweight analytics — surfaced via console for now so the
      // ingestion pipeline can pick them up without a new dependency.
      const durationMs = Math.round(performance.now() - startedAt);
      try {
        // eslint-disable-next-line no-console
        console.info("[exam-context] exam_switch", { from, to, durationMs });
      } catch {}

      return () => clearTimeout(t);
    }
    prevPrimaryRef.current = primaryId;
  }, [primaryId, qc]);

  const value = useMemo<ExamContextValue>(() => {
    const prefs = prefsQuery.data;
    const exams = examsQuery.data ?? [];
    const categories = categoriesQuery.data ?? [];

    const primaryRow: ExamRow | undefined = primaryId
      ? exams.find((e) => e.id === primaryId)
      : undefined;
    const category = primaryRow
      ? categories.find((c) => c.id === primaryRow.category_id) ?? null
      : null;

    const currentPrimaryExam: PrimaryExam | null = prefs?.primary
      ? {
          id: prefs.primary.id,
          name: prefs.primary.name,
          shortName: prefs.primary.short_name,
          slug: primaryRow?.slug ?? null,
          source: (prefs.primary.source === "custom" ? "custom" : "official") as "custom" | "official",
        }
      : null;

    return {
      isLoading:
        prefsQuery.isLoading || profileQuery.isLoading || examsQuery.isLoading || categoriesQuery.isLoading,
      hasSelection: !!currentPrimaryExam,
      currentPrimaryExam,
      secondaryExams: (prefs?.secondary ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        shortName: s.short_name,
        addedAt: s.added_at,
      })),
      examCategory: category,
      examSlug: primaryRow?.slug ?? null,
      customExam:
        currentPrimaryExam?.source === "custom" ? currentPrimaryExam : null,
      examHistory: (prefs?.history ?? []).map((h) => ({
        id: h.id,
        kind: h.kind,
        changedAt: h.changed_at,
        exam: h.exam
          ? { id: h.exam.id, name: h.exam.name, shortName: h.exam.short_name }
          : null,
      })),
      recentlySwitched,
      personalizationProfile: profileQuery.data ?? null,
      refresh: async () => {
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["exam-context", "prefs"] }),
          qc.invalidateQueries({ queryKey: ["exam-profile"] }),
        ]);
      },
    };
  }, [
    prefsQuery.data,
    prefsQuery.isLoading,
    profileQuery.data,
    profileQuery.isLoading,
    examsQuery.data,
    examsQuery.isLoading,
    categoriesQuery.data,
    categoriesQuery.isLoading,
    primaryId,
    recentlySwitched,
    qc,
  ]);

  return <ExamContext.Provider value={value}>{children}</ExamContext.Provider>;
}

/**
 * Read the global exam context. Must be called inside a component tree
 * wrapped by <ExamContextProvider /> (mounted in the authenticated layout).
 */
export function useExamContext(): ExamContextValue {
  const ctx = useContext(ExamContext);
  if (!ctx) {
    throw new Error("useExamContext() must be used within <ExamContextProvider />");
  }
  return ctx;
}

/** Safe variant for optional surfaces (e.g. shells that also render publicly). */
export function useOptionalExamContext(): ExamContextValue | null {
  return useContext(ExamContext);
}
