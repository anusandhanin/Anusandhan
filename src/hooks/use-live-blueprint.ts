import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  upsertBlueprint,
  type Blueprint,
} from "@/lib/mock-blueprints.functions";
import {
  validateBlueprint,
  type AggregatedValidation,
  type BlueprintSchema,
  type ValidationContext,
} from "@/lib/mock-blueprints/validation";
import {
  applyFixes,
  generateFixes,
  type FixPreview,
} from "@/lib/mock-blueprints/auto-fix";

export type SyncStatus =
  | "idle"
  | "saving"
  | "saved"
  | "validating"
  | "validated"
  | "needs-attention"
  | "sync-failed";

export interface TimelineEvent {
  id: string;
  at: number;
  title: string;
  detail?: string;
}

export interface UseLiveBlueprintOptions {
  initial: Blueprint;
  examId: string;
  context?: ValidationContext;
  autosaveMs?: number;
  validateMs?: number;
}

export interface UseLiveBlueprintReturn {
  blueprint: Blueprint;
  draft: BlueprintSchema;
  validation: AggregatedValidation;
  fixes: FixPreview[];
  status: SyncStatus;
  error: string | null;
  timeline: TimelineEvent[];
  update: (patch: Partial<BlueprintSchema>) => void;
  saveVersion: (summary?: string) => Promise<void>;
  applyFix: (fix: FixPreview) => Promise<void>;
  applyAllSafeFixes: () => Promise<void>;
  readyToGenerate: boolean;
}

const VALIDATOR_VERSION = "1.0.0";

export function useLiveBlueprint({
  initial,
  examId,
  context,
  autosaveMs = 900,
  validateMs = 250,
}: UseLiveBlueprintOptions): UseLiveBlueprintReturn {
  const save = useServerFn(upsertBlueprint);

  const [blueprint, setBlueprint] = useState<Blueprint>(initial);
  const [draft, setDraft] = useState<BlueprintSchema>(
    (initial.schema ?? {}) as BlueprintSchema,
  );
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([
    { id: `t-${Date.now()}`, at: Date.now(), title: "Blueprint opened" },
  ]);

  const validation = useMemo(
    () => validateBlueprint(draft, context ?? {}),
    [draft, context],
  );
  const fixes = useMemo(() => generateFixes(draft, validation.results), [draft, validation.results]);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const validateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);
  const prevReadiness = useRef(validation.readinessScore);

  const pushEvent = useCallback((title: string, detail?: string) => {
    setTimeline((prev) =>
      [{ id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), title, detail }, ...prev].slice(0, 100),
    );
  }, []);

  // React to readiness deltas -> notify via timeline
  useEffect(() => {
    const delta = validation.readinessScore - prevReadiness.current;
    if (Math.abs(delta) >= 3) {
      pushEvent(
        delta > 0 ? `Readiness +${delta}` : `Readiness ${delta}`,
        `Now ${validation.readinessScore}`,
      );
    }
    prevReadiness.current = validation.readinessScore;
    setStatus((s) =>
      s === "saving" || s === "sync-failed"
        ? s
        : validation.readyToGenerate
          ? "validated"
          : validation.counts.fail > 0
            ? "needs-attention"
            : "validated",
    );
  }, [validation.readinessScore, validation.readyToGenerate, validation.counts.fail, pushEvent]);

  const persist = useCallback(
    async (nextDraft: BlueprintSchema, bump = false, summary?: string) => {
      const mySeq = ++seq.current;
      setStatus("saving");
      setError(null);
      try {
        const row = await save({
          data: {
            id: blueprint.id,
            exam_id: examId,
            name: blueprint.name,
            goal: blueprint.goal ?? undefined,
            schema: nextDraft as Record<string, unknown>,
            metadata: {
              ...(blueprint.metadata ?? {}),
              validator_version: VALIDATOR_VERSION,
              last_validated_at: new Date().toISOString(),
              blocking_ids: validation.blockingIds,
              risk: validation.risk,
              ready_to_generate: validation.readyToGenerate,
            },
            raman_insights: validation.decisions as unknown[],
            validation_score: validation.validationScore,
            ai_confidence: validation.confidence,
            bump_version: bump,
            change_summary: summary,
          },
        });
        if (mySeq !== seq.current) return; // stale response
        setBlueprint(row);
        setStatus("validated");
        if (bump) pushEvent(`Version ${row.version} created`, summary);
      } catch (e) {
        if (mySeq !== seq.current) return;
        setError(e instanceof Error ? e.message : "Save failed");
        setStatus("sync-failed");
      }
    },
    [
      save,
      blueprint.id,
      blueprint.name,
      blueprint.goal,
      blueprint.metadata,
      examId,
      validation.blockingIds,
      validation.confidence,
      validation.decisions,
      validation.readyToGenerate,
      validation.risk,
      validation.validationScore,
      pushEvent,
    ],
  );

  const scheduleAutosave = useCallback(
    (next: BlueprintSchema) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        void persist(next, false);
      }, autosaveMs);
    },
    [persist, autosaveMs],
  );

  const update = useCallback(
    (patch: Partial<BlueprintSchema>) => {
      setDraft((prev) => {
        const next = { ...prev, ...patch };
        // Debounced validation status
        if (validateTimer.current) clearTimeout(validateTimer.current);
        setStatus("validating");
        validateTimer.current = setTimeout(() => setStatus("validated"), validateMs);
        scheduleAutosave(next);
        return next;
      });
      pushEvent("Blueprint edited", Object.keys(patch).join(", "));
    },
    [scheduleAutosave, pushEvent, validateMs],
  );

  const saveVersion = useCallback(
    async (summary?: string) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      await persist(draft, true, summary ?? "Manual save");
    },
    [persist, draft],
  );

  const applyFix = useCallback(
    async (fix: FixPreview) => {
      const next = applyFixes(draft, [fix]);
      setDraft(next);
      pushEvent("Fix applied", fix.title);
      await persist(next, true, `Applied: ${fix.title}`);
    },
    [draft, persist, pushEvent],
  );

  const applyAllSafeFixes = useCallback(async () => {
    const safe = fixes.filter((f) => f.safe);
    if (!safe.length) return;
    const next = applyFixes(draft, safe);
    setDraft(next);
    pushEvent("Auto-fixes applied", `${safe.length} safe`);
    await persist(next, true, `Applied ${safe.length} safe fixes`);
  }, [draft, fixes, persist, pushEvent]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (validateTimer.current) clearTimeout(validateTimer.current);
    };
  }, []);

  return {
    blueprint,
    draft,
    validation,
    fixes,
    status,
    error,
    timeline,
    update,
    saveVersion,
    applyFix,
    applyAllSafeFixes,
    readyToGenerate: validation.readyToGenerate,
  };
}
