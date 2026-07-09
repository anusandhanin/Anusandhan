export class EvaluationError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "EvaluationError";
    this.code = code;
  }
}
export class ValidationError extends EvaluationError {
  constructor(message: string) { super("VALIDATION_ERROR", message); this.name = "ValidationError"; }
}
export class ProviderUnavailableError extends EvaluationError {
  constructor(provider: string, message = "Provider unavailable") {
    super("PROVIDER_UNAVAILABLE", `${provider}: ${message}`);
    this.name = "ProviderUnavailableError";
  }
}
export class ThresholdFailureError extends EvaluationError {
  constructor(message: string) { super("THRESHOLD_FAILURE", message); this.name = "ThresholdFailureError"; }
}
export class PipelineFailureError extends EvaluationError {
  constructor(message: string) { super("PIPELINE_FAILURE", message); this.name = "PipelineFailureError"; }
}
export class ComparisonError extends EvaluationError {
  constructor(message: string) { super("COMPARISON_ERROR", message); this.name = "ComparisonError"; }
}
