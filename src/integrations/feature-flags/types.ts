/**
 * Feature flag types (Prompt 21.7).
 */

export type FlagEnvironment = "development" | "preview" | "production";

export interface FlagTargeting {
  userIds?: string[];
  roles?: string[];
  planIds?: string[];
  environments?: FlagEnvironment[];
  percentage?: number; // 0..100
}

export interface FlagDefinition {
  key: string;
  description?: string;
  enabled: boolean;
  killSwitch?: boolean;
  targeting?: FlagTargeting;
  variants?: Record<string, unknown>;
  defaultVariant?: string;
  updatedAt: string;
}

export interface FlagEvaluationContext {
  userId?: string;
  roles?: string[];
  planId?: string;
  environment?: FlagEnvironment;
}

export interface FlagEvaluation {
  key: string;
  enabled: boolean;
  variant?: string;
  reason:
    | "kill_switch"
    | "disabled"
    | "targeted"
    | "role"
    | "plan"
    | "environment"
    | "percentage"
    | "default"
    | "not_found";
}
