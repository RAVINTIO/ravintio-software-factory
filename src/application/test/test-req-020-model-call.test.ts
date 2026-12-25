// REGRESSION-CANDIDATE: covers callModel guarding, calling the provider, checking output policy, and recording every call with its digest, tokens, cost, and latency, tagged for human review
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { callModel } from "@ravintio/application";
import type { CallModelCommand } from "@ravintio/application";
import type { PromptDefinition } from "@ravintio/domain";
import { redactText } from "@ravintio/domain";
import { fakeDependencies } from "@ravintio/test-support";

const MODEL_ID = "test-model";
const PRICING = { inputPerMillionUsd: 4, outputPerMillionUsd: 20 };
const FAKE_BEARER = "Bearer fake.test.token-0000";

const PROMPT: PromptDefinition = {
  id: "fix-proposal",
  version: "1.0.0",
  instructions: "Propose a fix. Reply with one JSON object.",
  roles: ["fixer"],
  output: {
    properties: {
      summary: { type: "string", maxLength: 100 },
      confidence: { type: "number", minimum: 0, maximum: 1 },
      refused: { type: "boolean" },
    },
    required: ["summary", "confidence", "refused"],
  },
  refusalField: "refused",
  confidence: { field: "confidence", max: 0.9 },
  limits: { maxInputChars: 200, maxOutputTokens: 512, timeoutMs: 5000 },
};

function command(overrides: Partial<CallModelCommand> = {}): CallModelCommand {
  return {
    prompt: PROMPT,
    untrusted: `header ${FAKE_BEARER} trailer`,
    actorId: "worker-fixer",
    role: "fixer",
    correlationId: "corr-1",
    config: { modelId: MODEL_ID, pricing: PRICING, spendLimit: { limitUsd: 100, windowHours: 24 } },
    ...overrides,
  };
}

function good(confidence = 0.5, refused = false): string {
  return JSON.stringify({ summary: "fix the cart", confidence, refused });
}

function completed(text: string, inputTokens = 1234, outputTokens = 567) {
  return { kind: "completed" as const, text, inputTokens, outputTokens };
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

describe("req-020 callModel", () => {
  it("req-020 AC-1 an accepted call keeps its record with tokens, cost 0.016276, and latency 1000", async () => {
    const deps = fakeDependencies();
    deps.models.queue(completed(good()));

    const outcome = await callModel(deps, command());

    expect(outcome.kind).toBe("accepted");
    if (outcome.kind !== "accepted") return;
    expect(outcome.output).toEqual({ summary: "fix the cart", confidence: 0.5, refused: false });
    expect(outcome.call).toMatchObject({
      id: "finding-1",
      promptId: "fix-proposal",
      promptVersion: "1.0.0",
      provider: deps.models.name,
      modelId: MODEL_ID,
      actorId: "worker-fixer",
      role: "fixer",
      correlationId: "corr-1",
      latencyMs: 1000,
      inputTokens: 1234,
      outputTokens: 567,
      estimatedCostUsd: 0.016276,
      outcome: "accepted",
      reason: null,
      failureCategory: null,
      redactions: 1,
    });
    expect(outcome.call.output).toEqual(outcome.output);
    await expect(deps.modelCalls.get("finding-1")).resolves.toEqual(outcome.call);
    expect(deps.models.requests).toHaveLength(1);
    expect(deps.models.requests[0]?.untrusted).not.toContain("fake.test.token-0000");
    expect(deps.models.requests[0]?.untrusted).toContain("Bearer [REDACTED]");
  });

  it("req-020 AC-2 an overconfident object is rejected with reason overconfident", async () => {
    const deps = fakeDependencies();
    deps.models.queue(completed(good(0.95)));

    const outcome = await callModel(deps, command());

    expect(outcome.kind).toBe("rejected");
    if (outcome.kind === "invalid-command") return;
    expect(outcome.call).toMatchObject({ outcome: "rejected", reason: "overconfident", output: null, inputTokens: 1234, outputTokens: 567, estimatedCostUsd: 0.016276 });
  });

  it("req-020 AC-2 a refusal is recorded as refused", async () => {
    const deps = fakeDependencies();
    deps.models.queue(completed(good(0.5, true)));

    const outcome = await callModel(deps, command());

    expect(outcome.kind).toBe("refused");
    if (outcome.kind === "invalid-command") return;
    expect(outcome.call).toMatchObject({ outcome: "refused", output: null });
  });

  it("req-020 AC-2 a rate-limited failure is recorded as failed with zero tokens and its category", async () => {
    const deps = fakeDependencies();
    deps.models.queue({ kind: "failed", category: "rate-limited", detail: "slow down" });

    const outcome = await callModel(deps, command());

    expect(outcome.kind).toBe("failed");
    if (outcome.kind === "invalid-command") return;
    expect(outcome.call).toMatchObject({
      outcome: "failed",
      failureCategory: "rate-limited",
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      output: null,
    });
  });

  it("req-020 AC-2 a role outside the prompt is denied with one security event and no provider call", async () => {
    const deps = fakeDependencies();
    deps.models.queue(completed(good()));

    const outcome = await callModel(deps, command({ role: "triage", actorId: "worker-triage" }));

    expect(outcome.kind).toBe("denied");
    if (outcome.kind === "invalid-command") return;
    expect(outcome.call).toMatchObject({ outcome: "denied", reason: "role-not-allowed", inputDigest: "", latencyMs: 0, inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0, output: null });
    expect(deps.security.events).toHaveLength(1);
    expect(deps.security.events[0]).toMatchObject({
      kind: "denied-model-call",
      actorId: "worker-triage",
      role: "triage",
      promptId: "fix-proposal",
      correlationId: "corr-1",
    });
    expect(deps.models.requests).toHaveLength(0);
    await expect(deps.modelCalls.forCorrelation("corr-1")).resolves.toEqual([outcome.call]);
  });

  it("req-020 input over the limit is rejected as input-too-large with no provider call", async () => {
    const deps = fakeDependencies();
    deps.models.queue(completed(good()));

    const outcome = await callModel(deps, command({ untrusted: "x".repeat(201) }));

    expect(outcome.kind).toBe("rejected");
    if (outcome.kind === "invalid-command") return;
    expect(outcome.call).toMatchObject({ outcome: "rejected", reason: "input-too-large", latencyMs: 0, inputTokens: 0, outputTokens: 0, output: null });
    expect(deps.models.requests).toHaveLength(0);
    await expect(deps.modelCalls.get(outcome.call.id)).resolves.toEqual(outcome.call);
  });

  it("req-020 a malformed output is rejected as malformed", async () => {
    const deps = fakeDependencies();
    deps.models.queue(completed("not json"));

    const outcome = await callModel(deps, command());

    expect(outcome.kind).toBe("rejected");
    if (outcome.kind === "invalid-command") return;
    expect(outcome.call.reason).toBe("malformed");
  });

  it("req-020 inputDigest is the SHA-256 hex of the redacted text", async () => {
    const deps = fakeDependencies();
    deps.models.queue(completed(good()));
    const cmd = command();

    const outcome = await callModel(deps, cmd);

    if (outcome.kind === "invalid-command") throw new Error("expected a call");
    expect(outcome.call.inputDigest).toBe(sha256Hex(redactText(cmd.untrusted).value));
    expect(outcome.call.inputDigest).not.toBe(sha256Hex(cmd.untrusted));
  });

  it("req-020 the provider request carries modelId, instructions, redacted untrusted text, maxOutputTokens, and timeoutMs", async () => {
    const deps = fakeDependencies();
    deps.models.queue(completed(good()));
    const cmd = command();

    await callModel(deps, cmd);

    expect(deps.models.requests).toEqual([
      {
        modelId: MODEL_ID,
        instructions: PROMPT.instructions,
        untrusted: redactText(cmd.untrusted).value,
        maxOutputTokens: 512,
        timeoutMs: 5000,
      },
    ]);
  });

  it.each([
    ["blank actorId", { actorId: " " }],
    ["blank correlationId", { correlationId: "" }],
    ["blank config.modelId", { config: { modelId: "  ", pricing: PRICING, spendLimit: { limitUsd: 100, windowHours: 24 } } }],
    ["a bad prompt definition", { prompt: { ...PROMPT, version: "" } }],
  ] as const)("req-020 invalid-command for %s records nothing", async (_label, overrides) => {
    const deps = fakeDependencies();
    deps.models.queue(completed(good()));

    const outcome = await callModel(deps, command(overrides));

    expect(outcome.kind).toBe("invalid-command");
    expect(deps.models.requests).toHaveLength(0);
    await expect(deps.modelCalls.forCorrelation("corr-1")).resolves.toEqual([]);
    expect(deps.security.events).toEqual([]);
  });
});
