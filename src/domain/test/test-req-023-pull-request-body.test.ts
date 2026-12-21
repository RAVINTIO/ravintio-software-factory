// REGRESSION-CANDIDATE: covers the pull request title and body renderer (sections, redaction, mention breaking, size limits), tagged for human review
import { describe, expect, it } from "vitest";
import {
  MAX_PULL_REQUEST_BODY,
  MAX_PULL_REQUEST_TITLE,
  renderPullRequest,
  type CheckRun,
  type PullRequestInput,
} from "../src/index.ts";

const ZWSP = "\u200B";
const HEADINGS = ["Finding", "Evidence", "Diagnosis", "Change", "Tests", "Risk", "Uncertainty", "Review"] as const;
const REVIEW_SENTENCE = "A human must review and merge this pull request. The fixer never merges or approves it.";
const CUT_LINE = "(cut at 60000 characters)";

function makeInput(overrides: Partial<PullRequestInput> = {}): PullRequestInput {
  const before: CheckRun = { exitCode: 1, timedOut: false };
  const after: CheckRun = { exitCode: 0, timedOut: false };
  return {
    findingId: "finding-42",
    entryId: "entry-7",
    category: "page-error",
    route: "/checkout/:id",
    observationIds: ["obs-original-1", "obs-repro-2"],
    diagnosis: "The handler reads a missing field.",
    sourcePath: "src/app/checkout.ts",
    testPath: "src/app/checkout.test.ts",
    changedLines: 12,
    checkCommand: ["pnpm", "vitest", "run", "checkout"],
    before,
    after,
    risk: "Low risk, one branch changed.",
    uncertainty: "The cause may differ in production.",
    confidence: 0.8,
    ...overrides,
  };
}

function headingIndex(body: string, name: string): number {
  return body.indexOf(`## ${name}`);
}

function section(body: string, name: string): string {
  const start = headingIndex(body, name);
  const next = body.indexOf("\n## ", start + 1);
  return body.slice(start, next === -1 ? undefined : next);
}

describe("req-023-pull-request-body: renderPullRequest", () => {
  it("AC-1: holds all eight headings in order, observations, command and both exit codes", () => {
    const { body } = renderPullRequest(makeInput({ before: { exitCode: 3, timedOut: false }, after: { exitCode: 0, timedOut: false } }));
    const indexes = HEADINGS.map((h) => headingIndex(body, h));
    for (const index of indexes) {
      expect(index).toBeGreaterThanOrEqual(0);
    }
    expect([...indexes].sort((a, b) => a - b)).toEqual(indexes);
    expect(body).toContain("observation:obs-original-1");
    expect(body).toContain("observation:obs-repro-2");
    expect(body).toContain("pnpm vitest run checkout");
    expect(body).toContain("3");
    expect(section(body, "Tests")).toContain("0");
  });

  it("AC-2: redacts a bearer value and breaks the mention in the diagnosis", () => {
    const { body } = renderPullRequest(makeInput({ diagnosis: "Header was Bearer abc.def sent by @octocat" }));
    expect(body).toContain("Bearer [REDACTED]");
    expect(body).toContain(`@${ZWSP}octocat`);
    expect(body).not.toContain("Bearer abc.def");
    expect(body).not.toContain("@octocat");
  });

  it("AC-3: cuts a 200 character route title to 120 and a huge body to the limit", () => {
    const { title, body } = renderPullRequest(makeInput({ route: "/" + "r".repeat(199), diagnosis: "d".repeat(70_000) }));
    expect(MAX_PULL_REQUEST_TITLE).toBe(120);
    expect(MAX_PULL_REQUEST_BODY).toBe(60_000);
    expect(title).toHaveLength(120);
    expect(body.length).toBeLessThanOrEqual(60_000);
  });

  it("formats the title as Fix {category} on {route} ({findingId})", () => {
    expect(renderPullRequest(makeInput()).title).toBe("Fix page-error on /checkout/:id (finding-42)");
  });

  it("cuts a long title to the first 120 characters of the formatted title", () => {
    const route = "/" + "x".repeat(199);
    const full = `Fix page-error on ${route} (finding-42)`;
    expect(renderPullRequest(makeInput({ route })).title).toBe(full.slice(0, 120));
  });

  it("Finding section holds finding id, entry id, category and route", () => {
    const finding = section(renderPullRequest(makeInput()).body, "Finding");
    for (const text of ["finding-42", "entry-7", "page-error", "/checkout/:id"]) {
      expect(finding).toContain(text);
    }
  });

  it("Evidence section has one observation line per id", () => {
    const evidence = section(renderPullRequest(makeInput({ observationIds: ["a1", "b2", "c3"] })).body, "Evidence");
    const lines = evidence.split("\n").filter((l) => l.includes("observation:"));
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("observation:a1");
    expect(lines[1]).toContain("observation:b2");
    expect(lines[2]).toContain("observation:c3");
  });

  it("Change section holds source path, test path and changed-line count", () => {
    const change = section(renderPullRequest(makeInput({ changedLines: 12 })).body, "Change");
    expect(change).toContain("src/app/checkout.ts");
    expect(change).toContain("src/app/checkout.test.ts");
    expect(change).toContain("12");
  });

  it("Tests section holds the command joined by spaces and both runs with timeout flags", () => {
    const tests = section(
      renderPullRequest(makeInput({ before: { exitCode: null, timedOut: true }, after: { exitCode: 0, timedOut: false } })).body,
      "Tests",
    );
    expect(tests).toContain("pnpm vitest run checkout");
    expect(tests).toContain("true");
    expect(tests).toContain("false");
  });

  it("Diagnosis, Risk and Uncertainty sections hold their model text", () => {
    const { body } = renderPullRequest(makeInput({ diagnosis: "diag-text", risk: "risk-text", uncertainty: "uncertain-text" }));
    expect(section(body, "Diagnosis")).toContain("diag-text");
    expect(section(body, "Risk")).toContain("risk-text");
    expect(section(body, "Uncertainty")).toContain("uncertain-text");
  });

  it("puts confidence under Uncertainty to 2 decimal places", () => {
    const body = renderPullRequest(makeInput({ confidence: 0.8 })).body;
    expect(section(body, "Uncertainty")).toContain("0.80");
    const rounded = renderPullRequest(makeInput({ confidence: 0.12345 })).body;
    expect(section(rounded, "Uncertainty")).toContain("0.12");
    expect(section(rounded, "Uncertainty")).not.toContain("0.123");
  });

  it("Review section holds the sentence verbatim", () => {
    expect(section(renderPullRequest(makeInput()).body, "Review")).toContain(REVIEW_SENTENCE);
  });

  it("breaks every @ in diagnosis, risk and uncertainty", () => {
    const { body } = renderPullRequest(
      makeInput({ diagnosis: "ping @alice and @bob", risk: "cc @carol", uncertainty: "ask @dave" }),
    );
    for (const name of ["alice", "bob", "carol", "dave"]) {
      expect(body).toContain(`@${ZWSP}${name}`);
      expect(body).not.toContain(`@${name}`);
    }
  });

  it("redacts secrets in risk and uncertainty too", () => {
    const { body } = renderPullRequest(
      makeInput({ risk: "leaks Bearer fake-risk-token-000", uncertainty: "also Bearer fake-unsure-token-111" }),
    );
    expect(body).not.toContain("fake-risk-token-000");
    expect(body).not.toContain("fake-unsure-token-111");
    expect(body.match(/Bearer \[REDACTED\]/g)).toHaveLength(2);
  });

  it("does not add zero-width spaces to non-model fields such as paths", () => {
    const { body } = renderPullRequest(makeInput({ sourcePath: "node_modules/@scope/pkg/index.ts" }));
    expect(body).toContain("node_modules/@scope/pkg/index.ts");
  });

  it("never leaks the redacted secret anywhere in title or body", () => {
    const secret = "FAKE-SECRET-VALUE-000";
    const { title, body } = renderPullRequest(makeInput({ diagnosis: `Bearer ${secret}` }));
    expect(title).not.toContain(secret);
    expect(body).not.toContain(secret);
  });

  it("redacts a provider key that the model repeats in the diagnosis", () => {
    const key = "ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";
    const { body } = renderPullRequest(makeInput({ diagnosis: `the page leaked ${key}` }));
    expect(body).not.toContain(key);
    expect(body).toContain("the page leaked [REDACTED:key]");
  });

  it("ends a body over the limit with the cut marker line within the limit", () => {
    const { body } = renderPullRequest(makeInput({ diagnosis: "d".repeat(70_000) }));
    expect(body.length).toBeLessThanOrEqual(MAX_PULL_REQUEST_BODY);
    expect(body.endsWith(`\n${CUT_LINE}`)).toBe(true);
  });

  it("leaves a body under the limit uncut", () => {
    const { body } = renderPullRequest(makeInput());
    expect(body.length).toBeLessThan(MAX_PULL_REQUEST_BODY);
    expect(body).not.toContain(CUT_LINE);
    expect(body).toContain(REVIEW_SENTENCE);
  });

  it("returns a frozen result", () => {
    const result = renderPullRequest(makeInput());
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("does not mutate its input", () => {
    const input = makeInput({ diagnosis: "see @octocat Bearer abc.def" });
    const snapshot = structuredClone(input);
    renderPullRequest(input);
    expect(input).toEqual(snapshot);
  });
});

describe("req-023-pull-request-body: mutation-hardening", () => {
  it("renders the exact body, with blank lines between sections", () => {
    const { body } = renderPullRequest(makeInput({ before: { exitCode: null, timedOut: true } }));
    expect(body).toBe(
      [
        "## Finding",
        "- Finding: finding-42",
        "- Entry: entry-7",
        "- Category: page-error",
        "- Route: /checkout/:id",
        "",
        "## Evidence",
        "observation:obs-original-1",
        "observation:obs-repro-2",
        "",
        "## Diagnosis",
        "The handler reads a missing field.",
        "",
        "## Change",
        "- Source: src/app/checkout.ts",
        "- Test: src/app/checkout.test.ts",
        "- Changed lines: 12",
        "",
        "## Tests",
        "- Command: pnpm vitest run checkout",
        "- Without the fix: exit none, timed out true",
        "- With the fix: exit 0, timed out false",
        "",
        "## Risk",
        "Low risk, one branch changed.",
        "",
        "## Uncertainty",
        "The cause may differ in production.",
        "- Confidence: 0.80",
        "",
        "## Review",
        REVIEW_SENTENCE,
      ].join("\n"),
    );
  });

  it("keeps a body of exactly the limit uncut and cuts one character more", () => {
    const base = renderPullRequest(makeInput({ diagnosis: "" })).body.length;
    const exact = renderPullRequest(makeInput({ diagnosis: "x".repeat(MAX_PULL_REQUEST_BODY - base) })).body;
    expect(exact.length).toBe(MAX_PULL_REQUEST_BODY);
    expect(exact).not.toContain(CUT_LINE);
    const over = renderPullRequest(makeInput({ diagnosis: "x".repeat(MAX_PULL_REQUEST_BODY - base + 1) })).body;
    expect(over.length).toBe(MAX_PULL_REQUEST_BODY);
    expect(over.endsWith(`\n${CUT_LINE}`)).toBe(true);
  });
});
