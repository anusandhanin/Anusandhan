import { CheckCircle2, AlertTriangle, XCircle, Sparkles, Wrench } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { AggregatedValidation, ValidationResult } from "@/lib/mock-blueprints/validation";
import type { FixPreview } from "@/lib/mock-blueprints/auto-fix";

interface Props {
  validation: AggregatedValidation;
  fixes?: FixPreview[];
  onApplyFix?: (fix: FixPreview) => void;
  onApplyAllSafe?: () => void;
  onGenerate?: () => void;
}

const statusIcon = (r: ValidationResult) =>
  r.status === "pass" ? (
    <CheckCircle2 className="h-4 w-4 text-green-500" />
  ) : r.status === "warning" ? (
    <AlertTriangle className="h-4 w-4 text-amber-500" />
  ) : (
    <XCircle className="h-4 w-4 text-red-500" />
  );

const riskColor: Record<string, string> = {
  low: "bg-green-500/10 text-green-600",
  medium: "bg-amber-500/10 text-amber-600",
  high: "bg-orange-500/10 text-orange-600",
  critical: "bg-red-500/10 text-red-600",
};

export function BlueprintHealthPanel({
  validation,
  fixes = [],
  onApplyFix,
  onApplyAllSafe,
  onGenerate,
}: Props) {
  const { results, decisions, validationScore, qualityScore, readinessScore, confidence, risk, counts, readyToGenerate } =
    validation;

  const safeFixCount = fixes.filter((f) => f.safe).length;

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-semibold">Blueprint Health</h3>
            <p className="text-xs text-muted-foreground">
              {counts.pass} pass · {counts.warning} warn · {counts.fail} fail
            </p>
          </div>
          <Badge className={riskColor[risk]}>Risk: {risk}</Badge>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Validation", value: validationScore },
            { label: "Quality", value: qualityScore },
            { label: "Readiness", value: readinessScore },
            { label: "Confidence", value: confidence },
          ].map((m) => (
            <div key={m.label} className="space-y-1">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">{m.label}</span>
                <span className="text-sm font-medium">{m.value}</span>
              </div>
              <Progress value={m.value} className="h-1.5" />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {safeFixCount > 0 && onApplyAllSafe && (
            <Button size="sm" variant="secondary" onClick={onApplyAllSafe}>
              <Wrench className="h-3.5 w-3.5 mr-1.5" />
              Apply {safeFixCount} safe fix{safeFixCount === 1 ? "" : "es"}
            </Button>
          )}
          {onGenerate && (
            <Button size="sm" disabled={!readyToGenerate} onClick={onGenerate}>
              {readyToGenerate ? "Generate Mock" : "Blocked by validation"}
            </Button>
          )}
        </div>
      </Card>

      <Card className="p-4">
        <h4 className="text-sm font-semibold mb-3">Validation Results</h4>
        <ul className="space-y-2">
          {results.map((r) => (
            <li key={r.id} className="flex items-start gap-2 text-sm">
              {statusIcon(r)}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{r.title}</span>
                  <Badge variant="outline" className="text-[10px] capitalize">
                    {r.severity}
                  </Badge>
                  <span className="text-xs text-muted-foreground ml-auto">{r.score}</span>
                </div>
                <p className="text-xs text-muted-foreground">{r.message}</p>
                {r.recommendation && r.status !== "pass" && (
                  <p className="text-xs text-primary mt-0.5">→ {r.recommendation}</p>
                )}
                {r.autoFixAvailable && onApplyFix && (
                  (() => {
                    const fix = fixes.find((f) => f.action === r.autoFixAction);
                    return fix ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-xs mt-1"
                        onClick={() => onApplyFix(fix)}
                      >
                        <Wrench className="h-3 w-3 mr-1" /> {fix.title}
                      </Button>
                    ) : null;
                  })()
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {decisions.length > 0 && (
        <Card className="p-4">
          <h4 className="text-sm font-semibold mb-3 flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-primary" />
            Raman Decision Log
          </h4>
          <ul className="space-y-3">
            {decisions.map((d) => (
              <li key={d.id} className="text-sm border-l-2 border-primary/40 pl-3">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{d.title}</span>
                  <Badge variant="outline" className="text-[10px] capitalize">
                    {d.priority}
                  </Badge>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {d.confidence}% conf
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{d.explanation}</p>
                {d.evidence.length > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Evidence: {d.evidence.join(" · ")}
                  </p>
                )}
                {d.recommendation && (
                  <p className="text-xs text-primary mt-0.5">→ {d.recommendation}</p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
