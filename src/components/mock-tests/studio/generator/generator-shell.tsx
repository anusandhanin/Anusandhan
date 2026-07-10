// Orchestration shell for the "create" view.
// Default: Smart AI Generator. Advanced Builder is one click away and is
// rendered by the parent (it is the legacy Creator implementation).

import { useState, type ReactNode } from "react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import { SmartGenerator } from "./smart-generator";
import { AdvancedBuilderLink } from "./advanced-builder-link";

export type GeneratorShellProps = {
  tests: MockTest[];
  attempts: MockAttempt[];
  onCancel: () => void;
  onCreated: (t: MockTest) => void;
  onPyq: () => void;
  /** The legacy Creator, rendered inside this shell when Advanced is opened. */
  renderAdvanced: (helpers: {
    onBackToSmart: () => void;
  }) => ReactNode;
};

export function GeneratorShell({
  tests, attempts, onCancel, onCreated, onPyq, renderAdvanced,
}: GeneratorShellProps) {
  const [mode, setMode] = useState<"smart" | "advanced">("smart");

  if (mode === "advanced") {
    return (
      <div className="space-y-4">
        {renderAdvanced({ onBackToSmart: () => setMode("smart") })}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SmartGenerator
        tests={tests}
        attempts={attempts}
        onCancel={onCancel}
        onCreated={onCreated}
        onPyq={onPyq}
        onOpenAdvanced={() => setMode("advanced")}
      />
      <AdvancedBuilderLink onOpen={() => setMode("advanced")} />
    </div>
  );
}
