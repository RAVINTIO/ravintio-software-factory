import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ModelCall, ModelCallStore } from "@ravintio/application";

type Made<S> = { store: S; close?: () => Promise<void> };

const SINCE = "2026-01-01T00:00:00.000Z";
const BEFORE_SINCE = "2025-12-31T23:59:59.999Z";
const AFTER_SINCE = "2026-01-01T00:00:00.001Z";

function spendCall(id: string, startedAt: string, estimatedCostUsd: number, overrides: Partial<ModelCall> = {}): ModelCall {
  return {
    id,
    promptId: "fix-proposal",
    promptVersion: "1.0.0",
    provider: "scripted",
    modelId: "test-model",
    actorId: "worker-fixer",
    role: "fixer",
    correlationId: `corr-${id}`,
    startedAt,
    latencyMs: 0,
    inputDigest: "",
    redactions: 0,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd,
    outcome: "accepted",
    reason: null,
    failureCategory: null,
    output: null,
    ...overrides,
  };
}

export function modelCallSpendContract(name: string, makeStore: () => Promise<Made<ModelCallStore>>): void {
  describe(`req-036 ${name} model call spend contract`, () => {
    let current: Made<ModelCallStore>;

    beforeEach(async () => {
      current = await makeStore();
    });

    afterEach(async () => {
      await current.close?.();
    });

    const record = async (...calls: ModelCall[]): Promise<void> => {
      for (const call of calls) await current.store.record(call);
    };

    it("req-036 an empty store has spent 0", async () => {
      await expect(current.store.spentSince(SINCE)).resolves.toBe(0);
    });

    it("req-036 spentSince counts calls at or after since, across correlation ids", async () => {
      await record(
        spendCall("call-before", BEFORE_SINCE, 5),
        spendCall("call-at", SINCE, 0.25),
        spendCall("call-after", AFTER_SINCE, 0.5),
      );

      await expect(current.store.spentSince(SINCE)).resolves.toBe(0.75);
    });

    it("req-036 spentSince is 0 when every call is older than since", async () => {
      await record(spendCall("call-before", BEFORE_SINCE, 5));

      await expect(current.store.spentSince(SINCE)).resolves.toBe(0);
    });

    it("req-036 spentSince rounds the sum to 6 decimal places", async () => {
      await record(spendCall("call-1", SINCE, 0.1), spendCall("call-2", SINCE, 0.2));

      await expect(current.store.spentSince(SINCE)).resolves.toBe(0.3);
    });

    it("req-036 failed and denied calls with cost 0 add nothing", async () => {
      await record(
        spendCall("call-1", SINCE, 0.016276),
        spendCall("call-2", SINCE, 0, { outcome: "failed", failureCategory: "rate-limited" }),
        spendCall("call-3", SINCE, 0, { outcome: "denied", reason: "spend limit reached" }),
      );

      await expect(current.store.spentSince(SINCE)).resolves.toBe(0.016276);
    });
  });
}
