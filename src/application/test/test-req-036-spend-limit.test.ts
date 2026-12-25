// REGRESSION-CANDIDATE: covers callModel denying a call once the spend in the window reaches the limit, tagged for human review
import { describe, expect, it } from "vitest";
import { COUNTER_NAMES, callModel } from "@ravintio/application";
import type { CallModelCommand, ModelCall } from "@ravintio/application";
import type { PromptDefinition, SpendLimit } from "@ravintio/domain";
import { checkSpendLimit } from "@ravintio/domain";
import { fakeDependencies } from "@ravintio/test-support";

const MODEL_ID = "test-model";
const PRICING = { inputPerMillionUsd: 4, outputPerMillionUsd: 20 };
const LIMIT: SpendLimit = { limitUsd: 1, windowHours: 24 };

// The fake clock starts at 2026-01-01T00:00:00.000Z and moves one second per reading.
const WINDOW_START = "2025-12-31T00:00:00.000Z";
const INSIDE = "2025-12-31T12:00:00.000Z";
const BEFORE = "2025-12-30T00:00:00.000Z";

const PROMPT: PromptDefinition = {
  id: "fix-proposal",
  version: "1.0.0",
  instructions: "Propose a fix. Reply with one JSON object.",
  roles: ["fixer"],
  output: {
    properties: { summary: { type: "string", maxLength: 100 }, refused: { type: "boolean" } },
    required: ["summary", "refused"],
  },
  refusalField: "refused",
  limits: { maxInputChars: 200, maxOutputTokens: 512, timeoutMs: 5000 },
};

function command(spendLimit: SpendLimit = LIMIT, overrides: Partial<CallModelCommand> = {}): CallModelCommand {
  return {
    prompt: PROMPT,
    untrusted: "page text",
    actorId: "worker-fixer",
    role: "fixer",
    correlationId: "corr-1",
    config: { modelId: MODEL_ID, pricing: PRICING, spendLimit },
    ...overrides,
  };
}

function prior(id: string, startedAt: string, estimatedCostUsd: number): ModelCall {
  return {
    id,
    promptId: "fix-proposal",
    promptVersion: "1.0.0",
    provider: "scripted",
    modelId: MODEL_ID,
    actorId: "worker-fixer",
    role: "fixer",
    correlationId: "corr-prior",
    startedAt,
    latencyMs: 10,
    inputDigest: "a".repeat(64),
    redactions: 0,
    inputTokens: 1,
    outputTokens: 1,
    estimatedCostUsd,
    outcome: "accepted",
    reason: null,
    failureCategory: null,
    output: { summary: "earlier" },
  };
}

async function seeded(...calls: ModelCall[]) {
  const deps = fakeDependencies();
  deps.models.queue({ kind: "completed", text: JSON.stringify({ summary: "fix the cart", refused: false }), inputTokens: 1, outputTokens: 1 });
  for (const call of calls) await deps.modelCalls.record(call);
  return deps;
}

type Deps = Awaited<ReturnType<typeof seeded>>;

const spendDenials = (deps: Deps) => deps.telemetry.counts.filter((c) => c.name === "ravintio.model.spend_denials");

describe("req-036 callModel spend limit", () => {
  it("req-036 AC-1 spend under the limit goes through and calls before the window do not count", async () => {
    const deps = await seeded(prior("prior-1", INSIDE, 0.4), prior("prior-2", BEFORE, 5));
    await expect(deps.modelCalls.spentSince(WINDOW_START)).resolves.toBe(0.4);

    const outcome = await callModel(deps, command());

    expect(outcome.kind).toBe("accepted");
    expect(deps.models.requests).toHaveLength(1);
    expect(spendDenials(deps)).toEqual([]);
  });

  it("req-036 AC-2 spend at the limit is denied, stored, counted once, and never reaches the provider", async () => {
    const deps = await seeded(prior("prior-1", INSIDE, 0.6), prior("prior-2", INSIDE, 0.4));

    const outcome = await callModel(deps, command());

    expect(outcome.kind).toBe("denied");
    if (outcome.kind === "invalid-command") return;
    expect(outcome.call).toMatchObject({
      outcome: "denied",
      reason: "spend limit reached",
      correlationId: "corr-1",
      inputDigest: "",
      redactions: 0,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: 0,
      failureCategory: null,
      output: null,
    });
    expect(deps.models.requests).toHaveLength(0);
    await expect(deps.modelCalls.forCorrelation("corr-1")).resolves.toEqual([outcome.call]);
    expect(deps.security.events).toEqual([]);
    expect(spendDenials(deps)).toHaveLength(1);
    expect(spendDenials(deps)[0]?.value).toBe(1);
  });

  it("req-036 COUNTER_NAMES holds the spend denial counter", () => {
    expect(COUNTER_NAMES).toContain("ravintio.model.spend_denials");
  });

  it.each([
    ["just inside a 24 hour window", 24, "2025-12-31T00:01:00.000Z", "denied"],
    ["just before a 24 hour window", 24, "2025-12-30T23:59:00.000Z", "accepted"],
    ["just inside a 1 hour window", 1, "2025-12-31T23:01:00.000Z", "denied"],
    ["just before a 1 hour window", 1, "2025-12-31T22:59:00.000Z", "accepted"],
  ])("req-036 spend %s gives the matching outcome", async (_label, windowHours, startedAt, expected) => {
    const deps = await seeded(prior("prior-1", startedAt, 1));

    const outcome = await callModel(deps, command({ limitUsd: 1, windowHours }));

    expect(outcome.kind).toBe(expected);
  });

  it("req-036 a role denial wins over the spend check", async () => {
    const deps = await seeded(prior("prior-1", INSIDE, 1));

    const outcome = await callModel(deps, command(LIMIT, { role: "triage", actorId: "worker-triage" }));

    if (outcome.kind === "invalid-command") throw new Error("expected a call");
    expect(outcome.call).toMatchObject({ outcome: "denied", reason: "role-not-allowed" });
    expect(deps.security.events).toHaveLength(1);
    expect(spendDenials(deps)).toEqual([]);
  });

  it("req-036 an oversized input is rejected before the spend check", async () => {
    const deps = await seeded(prior("prior-1", INSIDE, 1));

    const outcome = await callModel(deps, command(LIMIT, { untrusted: "x".repeat(201) }));

    if (outcome.kind === "invalid-command") throw new Error("expected a call");
    expect(outcome.call).toMatchObject({ outcome: "rejected", reason: "input-too-large" });
    expect(spendDenials(deps)).toEqual([]);
  });

  it.each([
    ["a limit of 0", { limitUsd: 0, windowHours: 24 }],
    ["a negative limit", { limitUsd: -1, windowHours: 24 }],
    ["a limit of 100001", { limitUsd: 100_001, windowHours: 24 }],
    ["a window of 0", { limitUsd: 1, windowHours: 0 }],
    ["a fractional window", { limitUsd: 1, windowHours: 1.5 }],
    ["a window of 745", { limitUsd: 1, windowHours: 745 }],
  ])("req-036 AC-3 %s is an invalid command that stores nothing", async (_label, spendLimit) => {
    const deps = await seeded();
    const problems = checkSpendLimit(spendLimit);
    expect(problems.length).toBeGreaterThan(0);

    const outcome = await callModel(deps, command(spendLimit));

    expect(outcome.kind).toBe("invalid-command");
    if (outcome.kind !== "invalid-command") return;
    expect(outcome.detail.startsWith("invalid spend limit: ")).toBe(true);
    for (const line of problems) expect(outcome.detail).toContain(line);
    expect(deps.models.requests).toHaveLength(0);
    await expect(deps.modelCalls.forCorrelation("corr-1")).resolves.toEqual([]);
    expect(deps.security.events).toEqual([]);
  });
});
