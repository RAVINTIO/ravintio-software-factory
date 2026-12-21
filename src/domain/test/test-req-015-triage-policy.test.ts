// REGRESSION-CANDIDATE: covers the triage severity table, confidence and reproducibility levels, impact and owner from the catalogue entry, the sightings floor, the promote, defer and reject reasons, and frozen versioned decisions, tagged for human review
import { describe, expect, it } from "vitest";
import {
  SEVERITIES,
  SIGNAL_CATEGORIES,
  TRIAGE_POLICY_VERSION,
  classifySignal,
  decideTriage,
  type CoverageEntry,
  type Level,
  type NormalisedSignal,
  type SignalCategory,
} from "../src/index.ts";

// Category to severity, as in the design policy table for triage-policy/v1.
const SEVERITY_TABLE: ReadonlyArray<readonly [SignalCategory, string]> = [
  ["page-crash", "critical"],
  ["navigation-failure", "high"],
  ["page-error", "high"],
  ["server-error", "high"],
  ["timeout", "medium"],
  ["client-error", "medium"],
  ["request-failure", "medium"],
  ["console-error", "medium"],
];

const ENTRY_ID = "checkout-flow";
const OWNER = "team-checkout";

// A fully populated coverage entry. Only traffic and owner matter to triage; the rest satisfy the type.
function entry(traffic: Level = "high", overrides: Partial<CoverageEntry> = {}): CoverageEntry {
  return {
    id: ENTRY_ID,
    environment: "staging",
    allowedHosts: ["shop.example.test"],
    auth: { method: "none" },
    startRoute: "/checkout",
    setup: [],
    cleanup: [],
    viewports: ["desktop"],
    browsers: ["chromium"],
    checks: ["functional"],
    risk: "medium",
    traffic,
    businessPriority: "high",
    owner: OWNER,
    reviewBy: "2027-03-31",
    ...overrides,
  };
}

// A normalised signal on the checkout route. The message is already normalised, so "" is an empty message.
function signal(category: SignalCategory, message = "boom"): NormalisedSignal {
  return { category, route: "/checkout", message };
}

describe("req-015", () => {
  describe("policy constants", () => {
    it("exports the policy version as triage-policy/v1", () => {
      expect(TRIAGE_POLICY_VERSION).toBe("triage-policy/v1");
    });

    it("exports the severities medium, high and critical as a frozen list", () => {
      expect(SEVERITIES).toEqual(["medium", "high", "critical"]);
      expect(Object.isFrozen(SEVERITIES)).toBe(true);
    });
  });

  describe("classifySignal severity", () => {
    it("covers every signal category in the severity table", () => {
      expect(SEVERITY_TABLE.map(([category]) => category).sort()).toEqual([...SIGNAL_CATEGORIES].sort());
    });

    it.each(SEVERITY_TABLE)("maps the %s category to %s severity", (category, severity) => {
      expect(classifySignal(signal(category), entry(), 1).severity).toBe(severity);
    });
  });

  describe("classifySignal confidence", () => {
    it.each([
      [1, "low"],
      [2, "medium"],
      [3, "high"],
      [10, "high"],
    ])("reads %i sightings as %s confidence", (sightings, confidence) => {
      expect(classifySignal(signal("page-error"), entry(), sightings).confidence).toBe(confidence);
    });
  });

  describe("classifySignal reproducibility", () => {
    it("reads one sighting as once", () => {
      expect(classifySignal(signal("page-error"), entry(), 1).reproducibility).toBe("once");
    });

    it("reads two sightings as repeated", () => {
      expect(classifySignal(signal("page-error"), entry(), 2).reproducibility).toBe("repeated");
    });
  });

  describe("classifySignal customer impact and owner", () => {
    it("takes customerImpact from the entry traffic level", () => {
      expect(classifySignal(signal("page-error"), entry("medium"), 1).customerImpact).toBe("medium");
    });

    it("takes owner from the entry owner", () => {
      expect(classifySignal(signal("page-error"), entry(), 1).owner).toBe(OWNER);
    });

    it("gives null customerImpact and null owner for an unknown entry", () => {
      const result = classifySignal(signal("page-error"), undefined, 1);
      expect(result.customerImpact).toBeNull();
      expect(result.owner).toBeNull();
    });
  });

  describe("classifySignal sightings floor", () => {
    it.each([0, -2, 1.5, NaN])("counts %s sightings as one sighting", (sightings) => {
      const result = classifySignal(signal("page-error"), entry(), sightings);
      expect(result.confidence).toBe("low");
      expect(result.reproducibility).toBe("once");
    });
  });

  describe("classifySignal output", () => {
    it("returns a frozen classification", () => {
      expect(Object.isFrozen(classifySignal(signal("page-error"), entry(), 1))).toBe(true);
    });
  });

  describe("decideTriage promotion", () => {
    it("promotes a repeated high severity signal with severity-threshold-met (AC-1)", () => {
      const decision = decideTriage({ normalised: signal("page-error"), entry: entry(), sightings: 2 });
      expect(decision.decision).toBe("promote");
      expect(decision.reason).toBe("severity-threshold-met");
      expect(decision.classification.confidence).toBe("medium");
      expect(decision.classification.reproducibility).toBe("repeated");
    });

    it("promotes a console-error seen three times on a high-traffic entry with repeat-threshold-met (AC-2)", () => {
      const decision = decideTriage({
        normalised: signal("console-error", "x failed"),
        entry: entry("high"),
        sightings: 3,
      });
      expect(decision.decision).toBe("promote");
      expect(decision.reason).toBe("repeat-threshold-met");
    });

    it("defers a console-error seen twice on a high-traffic entry with below-threshold (AC-2)", () => {
      const decision = decideTriage({
        normalised: signal("console-error", "x failed"),
        entry: entry("high"),
        sightings: 2,
      });
      expect(decision.decision).toBe("defer");
      expect(decision.reason).toBe("below-threshold");
    });

    it("defers a console-error seen three times on a low-traffic entry with below-threshold (AC-2)", () => {
      const decision = decideTriage({
        normalised: signal("console-error", "x failed"),
        entry: entry("low"),
        sightings: 3,
      });
      expect(decision.decision).toBe("defer");
      expect(decision.reason).toBe("below-threshold");
    });
  });

  describe("decideTriage boundaries", () => {
    it("defers a high severity signal seen once with below-threshold", () => {
      const decision = decideTriage({ normalised: signal("page-error"), entry: entry(), sightings: 1 });
      expect(decision.decision).toBe("defer");
      expect(decision.reason).toBe("below-threshold");
    });

    it("promotes a critical signal seen twice with severity-threshold-met", () => {
      const decision = decideTriage({ normalised: signal("page-crash", "page-crashed"), entry: entry(), sightings: 2 });
      expect(decision.decision).toBe("promote");
      expect(decision.reason).toBe("severity-threshold-met");
    });

    it("defers a medium signal seen three times on a low-traffic entry with below-threshold", () => {
      const decision = decideTriage({
        normalised: signal("timeout", "timeout"),
        entry: entry("low"),
        sightings: 3,
      });
      expect(decision.decision).toBe("defer");
      expect(decision.reason).toBe("below-threshold");
    });

    it("promotes a medium signal seen three times on a medium-traffic entry with repeat-threshold-met", () => {
      const decision = decideTriage({
        normalised: signal("timeout", "timeout"),
        entry: entry("medium"),
        sightings: 3,
      });
      expect(decision.decision).toBe("promote");
      expect(decision.reason).toBe("repeat-threshold-met");
    });

    it("defers a medium signal seen twice on a high-traffic entry with below-threshold", () => {
      const decision = decideTriage({
        normalised: signal("timeout", "timeout"),
        entry: entry("high"),
        sightings: 2,
      });
      expect(decision.decision).toBe("defer");
      expect(decision.reason).toBe("below-threshold");
    });

    it("treats a sightings count below 1 as one sighting", () => {
      const decision = decideTriage({ normalised: signal("page-error"), entry: entry(), sightings: 0 });
      expect(decision.decision).toBe("defer");
      expect(decision.reason).toBe("below-threshold");
    });
  });

  describe("decideTriage rejection", () => {
    it("rejects a signal on an unknown entry with unknown-entry (AC-3)", () => {
      const decision = decideTriage({ normalised: signal("page-error"), entry: undefined, sightings: 2 });
      expect(decision.decision).toBe("reject");
      expect(decision.reason).toBe("unknown-entry");
    });

    it("rejects a page-error whose message normalised to empty with empty-message (AC-3)", () => {
      const decision = decideTriage({ normalised: signal("page-error", ""), entry: entry(), sightings: 2 });
      expect(decision.decision).toBe("reject");
      expect(decision.reason).toBe("empty-message");
    });

    it("rejects a console-error whose message normalised to empty with empty-message", () => {
      const decision = decideTriage({ normalised: signal("console-error", ""), entry: entry(), sightings: 3 });
      expect(decision.decision).toBe("reject");
      expect(decision.reason).toBe("empty-message");
    });

    it("does not reject a client-error whose message is status 404", () => {
      const decision = decideTriage({
        normalised: signal("client-error", "status 404"),
        entry: entry(),
        sightings: 1,
      });
      expect(decision.decision).not.toBe("reject");
      expect(decision.reason).toBe("below-threshold");
    });

    it("does not reject a client-error with an empty message", () => {
      const decision = decideTriage({ normalised: signal("client-error", ""), entry: entry(), sightings: 1 });
      expect(decision.decision).not.toBe("reject");
      expect(decision.reason).toBe("below-threshold");
    });

    it("does not reject an outcome category page-crash with an empty message", () => {
      const decision = decideTriage({ normalised: signal("page-crash", ""), entry: entry(), sightings: 1 });
      expect(decision.decision).not.toBe("reject");
      expect(decision.reason).toBe("below-threshold");
    });

    it("reports unknown-entry before empty-message when both apply", () => {
      const decision = decideTriage({ normalised: signal("page-error", ""), entry: undefined, sightings: 1 });
      expect(decision.reason).toBe("unknown-entry");
    });
  });

  describe("decideTriage output", () => {
    it("carries the same classification that classifySignal returns", () => {
      const normalised = signal("console-error", "x failed");
      const decision = decideTriage({ normalised, entry: entry("medium"), sightings: 3 });
      expect(decision.classification).toEqual(classifySignal(normalised, entry("medium"), 3));
    });

    it("returns a frozen decision with a frozen classification", () => {
      const decision = decideTriage({ normalised: signal("page-error"), entry: entry(), sightings: 2 });
      expect(Object.isFrozen(decision)).toBe(true);
      expect(Object.isFrozen(decision.classification)).toBe(true);
    });

    it.each([
      ["a promote", { normalised: signal("page-error"), entry: entry(), sightings: 2 }],
      ["a defer", { normalised: signal("page-error"), entry: entry(), sightings: 1 }],
      ["an unknown-entry reject", { normalised: signal("page-error"), entry: undefined, sightings: 1 }],
      ["an empty-message reject", { normalised: signal("page-error", ""), entry: entry(), sightings: 1 }],
    ] as const)("sets policyVersion triage-policy/v1 on %s", (_label, input) => {
      expect(decideTriage(input).policyVersion).toBe("triage-policy/v1");
    });
  });
});
