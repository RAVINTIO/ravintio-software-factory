// REGRESSION-CANDIDATE: covers the model request guard (role check, redaction, input bound), the cost estimate, and the prompt definition checks, tagged for human review
import { describe, expect, it } from "vitest";
import {
  PROMPT_LIMIT_RANGES,
  checkPromptDefinition,
  estimateCost,
  guardModelRequest,
  type ModelPricing,
  type PromptDefinition,
  type TokenUsage,
} from "../src/index.ts";

function makePrompt(overrides: Partial<PromptDefinition> = {}): PromptDefinition {
  return {
    id: "test-prompt",
    version: "1",
    instructions: "Answer with the schema fields only.",
    roles: ["fixer"],
    output: {
      properties: {
        refused: { type: "boolean" },
        confidence: { type: "number" },
      },
      required: ["refused", "confidence"],
    },
    refusalField: "refused",
    confidence: { field: "confidence", max: 1 },
    limits: { maxInputChars: 40, maxOutputTokens: 1000, timeoutMs: 30_000 },
    ...overrides,
  };
}

const PRICING: ModelPricing = { inputPerMillionUsd: 4, outputPerMillionUsd: 20 };

function codes(problems: ReadonlyArray<{ readonly code: string }>): string[] {
  return problems.map((p) => p.code);
}

describe("req-019-request-guard: guardModelRequest", () => {
  it("AC-1: redacts a bearer value and reports ready with the count", () => {
    const result = guardModelRequest(makePrompt(), "fixer", "token Bearer abc.def");
    expect(result).toEqual({ kind: "ready", text: "token Bearer [REDACTED]", redactions: 1 });
  });

  it("AC-1: rejects redacted text over the limit with its length and the limit", () => {
    const result = guardModelRequest(makePrompt(), "fixer", "x".repeat(41));
    expect(result).toEqual({ kind: "rejected", reason: "input-too-large", length: 41, limit: 40 });
  });

  it("AC-1: denies a role outside the prompt roles", () => {
    expect(guardModelRequest(makePrompt(), "triage", "anything")).toEqual({
      kind: "denied",
      reason: "role-not-allowed",
    });
  });

  it("edge: accepts text of exactly the limit and never truncates", () => {
    const result = guardModelRequest(makePrompt(), "fixer", "y".repeat(40));
    expect(result).toEqual({ kind: "ready", text: "y".repeat(40), redactions: 0 });
  });

  it("edge: denies before redacting or measuring size", () => {
    const result = guardModelRequest(makePrompt(), "human", "z".repeat(500));
    expect(result).toEqual({ kind: "denied", reason: "role-not-allowed" });
  });

  it("edge: measures the length after redaction", () => {
    const prompt = makePrompt({ limits: { maxInputChars: 30, maxOutputTokens: 1000, timeoutMs: 30_000 } });
    // Raw text is 52 characters, redacted text is 23.
    const raw = "token Bearer abcdefghijklmnopqrstuvwxyz0123456789";
    expect(raw.length).toBeGreaterThan(30);
    expect(guardModelRequest(prompt, "fixer", raw)).toEqual({
      kind: "ready",
      text: "token Bearer [REDACTED]",
      redactions: 1,
    });
  });

  it("edge: rejects with the redacted length, not the raw length", () => {
    const prompt = makePrompt({ limits: { maxInputChars: 10, maxOutputTokens: 1000, timeoutMs: 30_000 } });
    const result = guardModelRequest(prompt, "fixer", "token Bearer abcdefghijklmnopqrstuvwxyz");
    expect(result).toEqual({ kind: "rejected", reason: "input-too-large", length: 23, limit: 10 });
  });

  it("edge: does not mutate the prompt", () => {
    const prompt = makePrompt();
    const before = JSON.stringify(prompt);
    guardModelRequest(prompt, "fixer", "token Bearer abc.def");
    expect(JSON.stringify(prompt)).toBe(before);
  });
});

describe("req-019-request-guard: estimateCost", () => {
  it("AC-2: prices 1,234 input and 567 output tokens at 4 and 20", () => {
    const usage: TokenUsage = { inputTokens: 1234, outputTokens: 567 };
    expect(estimateCost(usage, PRICING)).toBe(0.016276);
  });

  it("edge: zero tokens cost nothing", () => {
    expect(estimateCost({ inputTokens: 0, outputTokens: 0 }, PRICING)).toBe(0);
  });

  it("edge: a negative token count counts as 0", () => {
    expect(estimateCost({ inputTokens: -5, outputTokens: 1_000_000 }, PRICING)).toBe(20);
    expect(estimateCost({ inputTokens: 1_000_000, outputTokens: -1 }, PRICING)).toBe(4);
  });

  it("edge: a non-integer token count counts as 0", () => {
    expect(estimateCost({ inputTokens: 1.5, outputTokens: 1_000_000 }, PRICING)).toBe(20);
    expect(estimateCost({ inputTokens: 1_000_000, outputTokens: Number.NaN }, PRICING)).toBe(4);
  });

  it("edge: rounds to 6 decimal places", () => {
    // 1 token at 4 per million is 0.000004; 1 token at 1.5 per million is 0.0000015, which rounds to 0.000002.
    expect(estimateCost({ inputTokens: 1, outputTokens: 0 }, PRICING)).toBe(0.000004);
    expect(
      estimateCost({ inputTokens: 1, outputTokens: 0 }, { inputPerMillionUsd: 1.5, outputPerMillionUsd: 0 }),
    ).toBe(0.000002);
  });
});

describe("req-019-request-guard: PROMPT_LIMIT_RANGES", () => {
  it("holds the documented ranges and is frozen", () => {
    expect(PROMPT_LIMIT_RANGES).toEqual({
      maxInputChars: { min: 1, max: 200_000 },
      maxOutputTokens: { min: 1, max: 32_000 },
      timeoutMs: { min: 1_000, max: 300_000 },
    });
    expect(Object.isFrozen(PROMPT_LIMIT_RANGES)).toBe(true);
  });
});

describe("req-019-request-guard: checkPromptDefinition", () => {
  it("returns no problems for a good prompt", () => {
    expect(checkPromptDefinition(makePrompt())).toEqual([]);
  });

  it("AC-3: names each problem at its path, in field order", () => {
    const prompt = makePrompt({
      version: "  ",
      roles: [],
      limits: { maxInputChars: 40, maxOutputTokens: 1000, timeoutMs: 500 },
      output: { properties: { refused: { type: "string" }, confidence: { type: "number" } }, required: ["refused", "confidence"] },
    });
    expect(checkPromptDefinition(prompt)).toEqual([
      { code: "blank-field", path: "version" },
      { code: "no-roles", path: "roles" },
      { code: "limit-out-of-range", path: "limits.timeoutMs" },
      { code: "bad-refusal-field", path: "refusalField" },
    ]);
  });

  it("edge: flags a blank id and blank instructions", () => {
    const problems = checkPromptDefinition(makePrompt({ id: "", instructions: " \n" }));
    expect(problems).toEqual([
      { code: "blank-field", path: "id" },
      { code: "blank-field", path: "instructions" },
    ]);
  });

  it("edge: flags limits at both ends of each range and non-integers", () => {
    const low = checkPromptDefinition(
      makePrompt({ limits: { maxInputChars: 0, maxOutputTokens: 0, timeoutMs: 999 } }),
    );
    expect(low.map((p) => p.path)).toEqual(["limits.maxInputChars", "limits.maxOutputTokens", "limits.timeoutMs"]);
    expect(codes(low)).toEqual(["limit-out-of-range", "limit-out-of-range", "limit-out-of-range"]);

    const high = checkPromptDefinition(
      makePrompt({ limits: { maxInputChars: 200_001, maxOutputTokens: 32_001, timeoutMs: 300_001 } }),
    );
    expect(high.map((p) => p.path)).toEqual(["limits.maxInputChars", "limits.maxOutputTokens", "limits.timeoutMs"]);

    const fractional = checkPromptDefinition(
      makePrompt({ limits: { maxInputChars: 40.5, maxOutputTokens: 1000, timeoutMs: 30_000 } }),
    );
    expect(fractional).toEqual([{ code: "limit-out-of-range", path: "limits.maxInputChars" }]);
  });

  it("edge: accepts limits exactly on the range bounds", () => {
    const prompt = makePrompt({ limits: { maxInputChars: 1, maxOutputTokens: 32_000, timeoutMs: 300_000 } });
    expect(checkPromptDefinition(prompt)).toEqual([]);
  });

  it("edge: flags a refusal field that is missing, not required, or not boolean", () => {
    const missing = checkPromptDefinition(
      makePrompt({ refusalField: "absent" }),
    );
    expect(missing).toEqual([{ code: "bad-refusal-field", path: "refusalField" }]);

    const notRequired = checkPromptDefinition(
      makePrompt({
        output: { properties: { refused: { type: "boolean" }, confidence: { type: "number" } }, required: ["confidence"] },
      }),
    );
    expect(notRequired).toEqual([{ code: "bad-refusal-field", path: "refusalField" }]);
  });

  it("edge: flags a confidence field that is not a number property", () => {
    const prompt = makePrompt({
      output: { properties: { refused: { type: "boolean" }, confidence: { type: "string" } }, required: ["refused", "confidence"] },
    });
    expect(codes(checkPromptDefinition(prompt))).toEqual(["bad-confidence-field"]);
  });

  it("edge: flags a confidence max outside 0 to 1 and accepts the bounds", () => {
    expect(codes(checkPromptDefinition(makePrompt({ confidence: { field: "confidence", max: 1.5 } })))).toEqual([
      "bad-confidence-field",
    ]);
    expect(codes(checkPromptDefinition(makePrompt({ confidence: { field: "confidence", max: -0.1 } })))).toEqual([
      "bad-confidence-field",
    ]);
    expect(checkPromptDefinition(makePrompt({ confidence: { field: "confidence", max: 0 } }))).toEqual([]);
  });

  it("edge: a prompt without a confidence field has no confidence problem", () => {
    const { confidence: _omit, ...rest } = makePrompt();
    expect(checkPromptDefinition(rest)).toEqual([]);
  });

  it("edge: does not mutate the prompt", () => {
    const prompt = makePrompt({ roles: [] });
    const before = JSON.stringify(prompt);
    checkPromptDefinition(prompt);
    expect(JSON.stringify(prompt)).toBe(before);
  });

  it("edge: a confidence field missing from the properties is a bad-confidence-field problem", () => {
    const prompt = makePrompt({
      output: { properties: { refused: { type: "boolean" } }, required: ["refused"] },
    });
    expect(checkPromptDefinition(prompt)).toEqual([{ code: "bad-confidence-field", path: "confidence" }]);
  });

  it("edge: a bad confidence range reports the confidence path", () => {
    expect(checkPromptDefinition(makePrompt({ confidence: { field: "confidence", max: 2 } }))).toEqual([
      { code: "bad-confidence-field", path: "confidence" },
    ]);
  });
});
