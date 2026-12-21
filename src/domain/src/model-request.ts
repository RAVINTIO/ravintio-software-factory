import { redactText } from "./redaction.ts";
import type { PromptDefinition } from "./model-output.ts";
import type { Role } from "./states.ts";

export type GuardResult =
  | { readonly kind: "ready"; readonly text: string; readonly redactions: number }
  | { readonly kind: "denied"; readonly reason: "role-not-allowed" }
  | { readonly kind: "rejected"; readonly reason: "input-too-large"; readonly length: number; readonly limit: number };

/** Check the role, redact the untrusted text, then bound its size. Never truncates. */
export function guardModelRequest(prompt: PromptDefinition, role: Role, untrusted: string): GuardResult {
  if (!prompt.roles.includes(role)) return { kind: "denied", reason: "role-not-allowed" };
  const redacted = redactText(untrusted);
  const limit = prompt.limits.maxInputChars;
  if (redacted.value.length > limit) {
    return { kind: "rejected", reason: "input-too-large", length: redacted.value.length, limit };
  }
  return { kind: "ready", text: redacted.value, redactions: redacted.redactions };
}

export type TokenUsage = { readonly inputTokens: number; readonly outputTokens: number };
export type ModelPricing = { readonly inputPerMillionUsd: number; readonly outputPerMillionUsd: number };

/** A negative or non-integer token count counts as 0. */
function countedTokens(tokens: number): number {
  return Number.isInteger(tokens) && tokens > 0 ? tokens : 0;
}

/** Estimated cost in USD, rounded to 6 decimal places. */
export function estimateCost(usage: TokenUsage, pricing: ModelPricing): number {
  const micros =
    countedTokens(usage.inputTokens) * pricing.inputPerMillionUsd +
    countedTokens(usage.outputTokens) * pricing.outputPerMillionUsd;
  // Dividing by 1,000,000 then rounding to 6 places equals rounding the sum, then dividing.
  return Math.round(micros) / 1_000_000;
}

export const PROMPT_LIMIT_RANGES = Object.freeze({
  maxInputChars: { min: 1, max: 200_000 },
  maxOutputTokens: { min: 1, max: 32_000 },
  timeoutMs: { min: 1_000, max: 300_000 },
});

export type PromptProblem = {
  readonly code: "blank-field" | "limit-out-of-range" | "bad-refusal-field" | "bad-confidence-field" | "no-roles";
  readonly path: string;
};

const LIMIT_NAMES = ["maxInputChars", "maxOutputTokens", "timeoutMs"] as const;

/** Every problem in a prompt definition, in field order. */
export function checkPromptDefinition(prompt: PromptDefinition): readonly PromptProblem[] {
  const problems: PromptProblem[] = [];
  for (const name of ["id", "version", "instructions"] as const) {
    if (prompt[name].trim() === "") problems.push({ code: "blank-field", path: name });
  }
  if (prompt.roles.length === 0) problems.push({ code: "no-roles", path: "roles" });
  for (const name of LIMIT_NAMES) {
    const value = prompt.limits[name];
    const range = PROMPT_LIMIT_RANGES[name];
    if (!Number.isInteger(value) || value < range.min || value > range.max) {
      problems.push({ code: "limit-out-of-range", path: `limits.${name}` });
    }
  }
  const { properties, required } = prompt.output;
  const refusal = Object.hasOwn(properties, prompt.refusalField) ? properties[prompt.refusalField] : undefined;
  if (refusal?.type !== "boolean" || !required.includes(prompt.refusalField)) {
    problems.push({ code: "bad-refusal-field", path: "refusalField" });
  }
  if (prompt.confidence !== undefined) {
    const field = Object.hasOwn(properties, prompt.confidence.field) ? properties[prompt.confidence.field] : undefined;
    const max = prompt.confidence.max;
    if (field?.type !== "number" || !(max >= 0 && max <= 1)) {
      problems.push({ code: "bad-confidence-field", path: "confidence" });
    }
  }
  return problems;
}
