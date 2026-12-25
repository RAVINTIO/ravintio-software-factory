// REGRESSION-CANDIDATE: covers the spend limit ranges and the allowed or over-limit decision, tagged for human review
import { describe, expect, it } from "vitest";
import { SPEND_LIMIT_RANGES, checkSpendLimit, decideSpend, type SpendLimit } from "../src/index.ts";

const limit = (overrides: Partial<SpendLimit> = {}): SpendLimit => ({ limitUsd: 1, windowHours: 24, ...overrides });

describe("req-036 spend limit ranges", () => {
  it("req-036 SPEND_LIMIT_RANGES holds the bounds and is frozen", () => {
    expect(SPEND_LIMIT_RANGES).toEqual({ limitUsd: { min: 0, max: 100_000 }, windowHours: { min: 1, max: 744 } });
    expect(Object.isFrozen(SPEND_LIMIT_RANGES)).toBe(true);
  });
});

describe("req-036 checkSpendLimit", () => {
  it("req-036 a valid limit gives no problem", () => {
    expect(checkSpendLimit(limit())).toEqual([]);
  });

  it.each([0.000001, 100_000])("req-036 limitUsd %s is valid", (limitUsd) => {
    expect(checkSpendLimit(limit({ limitUsd }))).toEqual([]);
  });

  it.each([0, -1, -0.000001, 100_000.000001, 100_001, Number.NaN, Infinity, -Infinity])(
    "req-036 AC-3 limitUsd %s gives one problem line",
    (limitUsd) => {
      const problems = checkSpendLimit(limit({ limitUsd }));

      expect(problems).toHaveLength(1);
      expect(problems[0]).not.toBe("");
    },
  );

  it.each([1, 2, 743, 744])("req-036 windowHours %s is valid", (windowHours) => {
    expect(checkSpendLimit(limit({ windowHours }))).toEqual([]);
  });

  it.each([0, -1, 745, 1.5, 743.5, Number.NaN, Infinity])(
    "req-036 AC-3 windowHours %s gives one problem line",
    (windowHours) => {
      const problems = checkSpendLimit(limit({ windowHours }));

      expect(problems).toHaveLength(1);
      expect(problems[0]).not.toBe("");
    },
  );

  it("req-036 two bad fields give two different lines", () => {
    const problems = checkSpendLimit({ limitUsd: 0, windowHours: 0 });

    expect(problems).toHaveLength(2);
    expect(new Set(problems).size).toBe(2);
  });
});

describe("req-036 decideSpend", () => {
  it.each([0, 0.999999])("req-036 spend %s below the limit of 1 is allowed", (spent) => {
    expect(decideSpend(spent, limit())).toEqual({ kind: "allowed" });
  });

  it.each([1, 1.000001, 50])("req-036 spend %s at or above the limit of 1 is over-limit", (spent) => {
    expect(decideSpend(spent, limit())).toEqual({ kind: "over-limit" });
  });

  it.each([Number.NaN, Infinity, -Infinity])("req-036 a spend of %s is over-limit", (spent) => {
    expect(decideSpend(spent, limit())).toEqual({ kind: "over-limit" });
  });
});
