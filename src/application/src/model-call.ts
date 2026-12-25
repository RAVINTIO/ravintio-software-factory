import { createHash } from "node:crypto";
import {
  checkOutputPolicy,
  checkPromptDefinition,
  checkSpendLimit,
  decideSpend,
  estimateCost,
  guardModelRequest,
} from "@ravintio/domain";
import type { ModelPricing, OutputValue, PromptDefinition, Role, SpendLimit } from "@ravintio/domain";
import type { Dependencies, ModelCall } from "./ports.ts";
import { recordSecurityEvent, telemetryAttributes } from "./telemetry.ts";

export type ModelGatewayConfig = {
  readonly modelId: string;
  readonly pricing: ModelPricing;
  readonly spendLimit: SpendLimit;
};

export type CallModelCommand = {
  readonly prompt: PromptDefinition;
  readonly untrusted: string;
  readonly actorId: string;
  readonly role: Role;
  readonly correlationId: string;
  readonly config: ModelGatewayConfig;
};

export type CallModelOutcome =
  | { readonly kind: "accepted"; readonly output: OutputValue; readonly call: ModelCall }
  | { readonly kind: "refused" | "rejected" | "failed" | "denied"; readonly call: ModelCall }
  | { readonly kind: "invalid-command"; readonly detail: string };

export const SPEND_LIMIT_REASON = "spend limit reached";
const SPEND_REASON = SPEND_LIMIT_REASON;
const HOUR_MS = 3_600_000;

const blank = (value: string): boolean => value.trim() === "";
const sha256Hex = (text: string): string => createHash("sha256").update(text).digest("hex");

export async function callModel(deps: Dependencies, command: CallModelCommand): Promise<CallModelOutcome> {
  const { prompt, config } = command;
  if (blank(command.actorId) || blank(command.correlationId) || blank(config.modelId)) {
    return { kind: "invalid-command", detail: "actorId, correlationId and config.modelId must be non-empty" };
  }
  const problems = checkPromptDefinition(prompt);
  if (problems.length > 0) {
    return { kind: "invalid-command", detail: `invalid prompt definition: ${JSON.stringify(problems)}` };
  }

  const spendProblems = checkSpendLimit(config.spendLimit);
  if (spendProblems.length > 0) {
    return { kind: "invalid-command", detail: `invalid spend limit: ${spendProblems.join("; ")}` };
  }

  const attributes = {
    "prompt.id": prompt.id,
    "prompt.version": prompt.version,
    "model.provider": deps.models.name,
    "model.id": config.modelId,
    "actor.role": command.role,
    "correlation.id": command.correlationId,
  };
  return deps.telemetry.span("model.call", telemetryAttributes(attributes), async (span) => {
    const result = await performCall(deps, command);
    const { call } = result;
    const ended = { outcome: call.outcome, "failure.category": call.failureCategory };
    span.set(telemetryAttributes(ended));
    const counted = { ...attributes, ...ended };
    deps.telemetry.count("ravintio.model.calls", 1, telemetryAttributes(counted));
    deps.telemetry.count("ravintio.model.tokens", call.inputTokens, telemetryAttributes({ ...counted, "token.kind": "input" }));
    deps.telemetry.count("ravintio.model.tokens", call.outputTokens, telemetryAttributes({ ...counted, "token.kind": "output" }));
    deps.telemetry.record("ravintio.model.cost", call.estimatedCostUsd, telemetryAttributes(counted));
    if (call.outcome === "denied" && call.reason === SPEND_REASON) {
      deps.telemetry.count("ravintio.model.spend_denials", 1, telemetryAttributes(counted));
    }
    return result;
  });
}

// Runs a validated command; every path stores one ModelCall.
async function performCall(
  deps: Dependencies,
  command: CallModelCommand,
): Promise<Exclude<CallModelOutcome, { readonly kind: "invalid-command" }>> {
  const { prompt, config } = command;
  const base = {
    promptId: prompt.id,
    promptVersion: prompt.version,
    provider: deps.models.name,
    modelId: config.modelId,
    actorId: command.actorId,
    role: command.role,
    correlationId: command.correlationId,
  };
  const empty = {
    latencyMs: 0,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
    failureCategory: null,
    output: null,
  } as const;

  const guard = guardModelRequest(prompt, command.role, command.untrusted);
  if (guard.kind === "denied") {
    const occurredAt = deps.clock.now();
    await recordSecurityEvent(deps, {
      kind: "denied-model-call",
      occurredAt,
      actorId: command.actorId,
      role: command.role,
      promptId: prompt.id,
      correlationId: command.correlationId,
    });
    const call: ModelCall = {
      ...base, ...empty, id: deps.ids.next(), startedAt: occurredAt,
      inputDigest: "", redactions: 0, outcome: "denied", reason: guard.reason,
    };
    await deps.modelCalls.record(call);
    return { kind: "denied", call };
  }
  if (guard.kind === "rejected") {
    const call: ModelCall = {
      ...base, ...empty, id: deps.ids.next(), startedAt: deps.clock.now(),
      inputDigest: "", redactions: 0, outcome: "rejected", reason: guard.reason,
    };
    await deps.modelCalls.record(call);
    return { kind: "rejected", call };
  }

  const checkedAt = deps.clock.now();
  const since = new Date(Date.parse(checkedAt) - config.spendLimit.windowHours * HOUR_MS).toISOString();
  if (decideSpend(await deps.modelCalls.spentSince(since), config.spendLimit).kind === "over-limit") {
    const call: ModelCall = {
      ...base, ...empty, id: deps.ids.next(), startedAt: checkedAt,
      inputDigest: "", redactions: 0, outcome: "denied", reason: SPEND_REASON,
    };
    await deps.modelCalls.record(call);
    return { kind: "denied", call };
  }

  const startedAt = deps.clock.now();
  const response = await deps.models.complete({
    modelId: config.modelId,
    instructions: prompt.instructions,
    untrusted: guard.text,
    maxOutputTokens: prompt.limits.maxOutputTokens,
    timeoutMs: prompt.limits.timeoutMs,
  });
  const latencyMs = Date.parse(deps.clock.now()) - Date.parse(startedAt);
  const known = {
    ...base, ...empty, id: deps.ids.next(), startedAt, latencyMs,
    inputDigest: sha256Hex(guard.text), redactions: guard.redactions,
  };

  if (response.kind === "failed") {
    const call: ModelCall = { ...known, outcome: "failed", reason: null, failureCategory: response.category };
    await deps.modelCalls.record(call);
    return { kind: "failed", call };
  }

  const usage = { inputTokens: response.inputTokens, outputTokens: response.outputTokens };
  const costed = { ...known, ...usage, estimatedCostUsd: estimateCost(usage, config.pricing) };
  const verdict = checkOutputPolicy(prompt, response.text);
  if (verdict.kind === "accepted") {
    const call: ModelCall = { ...costed, outcome: "accepted", reason: null, output: verdict.value };
    await deps.modelCalls.record(call);
    return { kind: "accepted", output: verdict.value, call };
  }
  const call: ModelCall =
    verdict.kind === "refused"
      ? { ...costed, outcome: "refused", reason: null }
      : { ...costed, outcome: "rejected", reason: verdict.reason };
  await deps.modelCalls.record(call);
  return { kind: call.outcome === "refused" ? "refused" : "rejected", call };
}
