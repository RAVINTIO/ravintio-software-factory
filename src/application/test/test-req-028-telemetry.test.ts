// REGRESSION-CANDIDATE: covers telemetry attribute allowlisting and use case signals carrying no free text, tagged for human review
//
// Shape required of RecordingTelemetry (exported from @ravintio/test-support, returned by fakeDependencies() as `telemetry`):
//   spans:   { name: string; attributes: Record<string, string | number | boolean>;
//              set: Record<string, string | number | boolean>;   // merge of every SpanHandle.set call
//              errorType: string | null }[]                       // thrown error class name, else null
//   counts:  { name: string; value: number; attributes: Record<string, string | number | boolean> }[]
//   records: { name: string; value: number; attributes: Record<string, string | number | boolean> }[]
import { describe, expect, it } from "vitest";
import {
  COUNTER_NAMES,
  HISTOGRAM_NAMES,
  SPAN_NAMES,
  TELEMETRY_ATTRIBUTE_KEYS,
  callModel,
  recordCandidate,
  runDiscovery,
  telemetryAttributes,
  transitionFinding,
} from "../src/index.ts";
import type { JourneyRequest, RawJourney } from "../src/index.ts";
import { VIEWPORT_SIZES, parseCatalogue, type Catalogue, type PromptDefinition } from "@ravintio/domain";
import { FakeJourneyRunner, RecordingTelemetry, exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

const VALUE_PATTERN = /^[A-Za-z0-9._:/@+-]*$/;
const EMAIL = "jane.doe@example.com";
const SENTENCE = "Contact the shop owner about the broken cart";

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
  limits: { maxInputChars: 500, maxOutputTokens: 512, timeoutMs: 5000 },
};

function catalogue(): Catalogue {
  const base = JSON.parse(exampleCatalogueText()) as { entries: Record<string, unknown>[] };
  const entries = base.entries.map((entry) => ({ ...entry, browsers: ["chromium"] }));
  const parsed = parseCatalogue({ ...base, entries });
  if (parsed.kind !== "valid") throw new Error("catalogue must be valid");
  return parsed.catalogue;
}

const modelCommand = (untrusted: string) => ({
  prompt: PROMPT,
  untrusted,
  actorId: "worker-fixer",
  role: "fixer" as const,
  correlationId: "corr-1",
  config: { modelId: "test-model", pricing: { inputPerMillionUsd: 4, outputPerMillionUsd: 20 } },
});

const completedReply = { kind: "completed" as const, text: JSON.stringify({ summary: SENTENCE, refused: false }), inputTokens: 1234, outputTokens: 567 };

type Deps = ReturnType<typeof fakeDependencies>;

async function seedTriaging(deps: Deps): Promise<void> {
  await recordCandidate(deps, {
    idempotencyKey: "k-create",
    actorId: "worker-discovery",
    role: "discovery",
    correlationId: "corr-1",
    reason: SENTENCE,
    evidenceRefs: ["ev-1"],
  });
}

const move = (key: string, expectedVersion: number, to: "Triaging" | "Ready" | "InProgress") => ({
  idempotencyKey: key,
  findingId: "finding-1",
  expectedVersion,
  actorId: "worker-triage",
  role: "triage" as const,
  to,
  correlationId: "corr-1",
  reason: SENTENCE,
  evidenceRefs: ["ev-2"],
});

// Attributes given at start merged with attributes set during the run.
const merged = (span: { attributes: object; set: object }): Record<string, unknown> => ({ ...span.attributes, ...span.set });

describe("req-028-telemetry: names and attribute keys", () => {
  it("lists the span, counter and histogram names", () => {
    expect([...SPAN_NAMES]).toEqual(["worker.step", "worker.control", "finding.transition", "model.call", "browser.session"]);
    expect([...COUNTER_NAMES]).toEqual([
      "ravintio.worker.steps",
      "ravintio.worker.controls",
      "ravintio.finding.transitions",
      "ravintio.model.calls",
      "ravintio.model.tokens",
      "ravintio.browser.sessions",
      "ravintio.browser.blocked_requests",
      "ravintio.security.events",
    ]);
    expect([...HISTOGRAM_NAMES]).toEqual(["ravintio.worker.step.duration", "ravintio.model.cost"]);
  });

  it("lists the allowlisted attribute keys", () => {
    expect([...TELEMETRY_ATTRIBUTE_KEYS].sort()).toEqual(
      [
        "correlation.id", "worker.id", "worker.step", "worker.state", "worker.command", "checkpoint.id", "replay.of",
        "outcome", "finding.id", "finding.from", "finding.to", "actor.role", "prompt.id", "prompt.version",
        "model.provider", "model.id", "failure.category", "token.kind", "browser.name", "viewport.name",
        "journey.entry", "security.kind", "error.type",
      ].sort(),
    );
  });
});

describe("req-028-telemetry: AC-1 telemetryAttributes", () => {
  it("keeps allowlisted ids, finite numbers, booleans and strings of up to 128 allowed characters", () => {
    const input = {
      "correlation.id": "corr-1",
      "worker.id": "a".repeat(128),
      "model.id": "vendor/m_1.0:beta@x+y-z",
      "replay.of": "",
      "token.kind": 7,
      outcome: false,
    };
    expect(telemetryAttributes(input)).toEqual(input);
  });

  it("drops unknown keys and unsafe values", () => {
    const result = telemetryAttributes({
      "finding.id": "finding-1",
      outcome: true,
      "page.text": "hello",
      "worker.id": "a".repeat(129),
      "model.id": "two words",
      "prompt.id": Number.NaN,
      "prompt.version": Number.POSITIVE_INFINITY,
      "model.provider": { name: "x" },
      "viewport.name": null,
      "browser.name": undefined,
      "journey.entry": "line\nbreak",
    });
    expect(result).toStrictEqual({ "finding.id": "finding-1", outcome: true });
  });
});

describe("req-028-telemetry: AC-2 use cases emit their signals", () => {
  it("a committed transition gives a finding.transition span and a transitions count", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);
    const outcome = await transitionFinding(deps, move("k-triage", 1, "Triaging"));
    expect(outcome.kind).toBe("committed");

    const expected = {
      "finding.id": "finding-1",
      "finding.from": "Candidate",
      "finding.to": "Triaging",
      "actor.role": "triage",
      "correlation.id": "corr-1",
      outcome: "committed",
    };
    const span = deps.telemetry.spans.find((s) => s.name === "finding.transition" && merged(s)["finding.to"] === "Triaging");
    if (span === undefined) throw new Error("expected a finding.transition span");
    expect(merged(span)).toMatchObject(expected);
    expect(span.errorType).toBeNull();
    const counted = deps.telemetry.counts.filter(
      (c) => c.name === "ravintio.finding.transitions" && c.attributes["finding.to"] === "Triaging",
    );
    expect(counted).toHaveLength(1);
    expect(counted[0]?.value).toBe(1);
    expect(counted[0]?.attributes).toMatchObject({
      "finding.from": "Candidate",
      "actor.role": "triage",
      outcome: "committed",
    });
  });

  it("a role-denied transition gives a security events count and no transitions count", async () => {
    const deps = fakeDependencies();
    await seedTriaging(deps);
    await transitionFinding(deps, move("k-triage", 1, "Triaging"));
    await transitionFinding(deps, move("k-ready", 2, "Ready"));
    const outcome = await transitionFinding(deps, move("k-denied", 3, "InProgress"));
    expect(outcome).toMatchObject({ kind: "rejected", reason: "role-not-authorised" });

    const security = deps.telemetry.counts.filter((c) => c.name === "ravintio.security.events");
    expect(security).toEqual([{ name: "ravintio.security.events", value: 1, attributes: { "security.kind": "denied-transition" } }]);
    expect(
      deps.telemetry.counts.filter(
        (c) => c.name === "ravintio.finding.transitions" && c.attributes["finding.to"] === "InProgress",
      ),
    ).toHaveLength(0);
  });

  it("callModel gives a model.call span, a calls count, two tokens counts and a cost record", async () => {
    const deps = fakeDependencies();
    deps.models.queue(completedReply);
    const outcome = await callModel(deps, modelCommand("page text"));
    expect(outcome.kind).toBe("accepted");

    const attributes = {
      "prompt.id": "fix-proposal",
      "prompt.version": "1.0.0",
      "model.provider": deps.models.name,
      "model.id": "test-model",
      "actor.role": "fixer",
      "correlation.id": "corr-1",
      outcome: "accepted",
    };
    const spans = deps.telemetry.spans.filter((s) => s.name === "model.call");
    expect(spans).toHaveLength(1);
    expect(merged(spans[0]!)).toMatchObject(attributes);

    const calls = deps.telemetry.counts.filter((c) => c.name === "ravintio.model.calls");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.value).toBe(1);
    expect(calls[0]?.attributes).toMatchObject(attributes);

    const tokens = deps.telemetry.counts.filter((c) => c.name === "ravintio.model.tokens");
    expect(tokens.map((c) => [c.attributes["token.kind"], c.value]).sort()).toEqual([
      ["input", 1234],
      ["output", 567],
    ]);

    const cost = deps.telemetry.records.filter((r) => r.name === "ravintio.model.cost");
    expect(cost).toHaveLength(1);
    expect(cost[0]?.value).toBe(0.016276);
    expect(cost[0]?.attributes).toMatchObject({ "model.id": "test-model" });
  });

  it("runDiscovery gives a browser.session span, a sessions count and a blocked requests count", async () => {
    const deps = fakeDependencies();
    const outcome = await runDiscovery(deps, { catalogue: catalogue(), correlationId: "corr-1" });
    if (outcome.kind !== "observed") throw new Error("expected observed");

    const attributes = {
      "browser.name": "chromium",
      "viewport.name": outcome.selection.viewport,
      "journey.entry": outcome.selection.entryId,
      "correlation.id": "corr-1",
      outcome: "completed",
    };
    const spans = deps.telemetry.spans.filter((s) => s.name === "browser.session");
    expect(spans).toHaveLength(1);
    expect(merged(spans[0]!)).toMatchObject(attributes);

    const sessions = deps.telemetry.counts.filter((c) => c.name === "ravintio.browser.sessions");
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.value).toBe(1);
    expect(sessions[0]?.attributes).toMatchObject(attributes);

    const blocked = deps.telemetry.counts.filter((c) => c.name === "ravintio.browser.blocked_requests");
    expect(blocked).toHaveLength(1);
    expect(blocked[0]?.value).toBe(1);

    const security = deps.telemetry.counts.filter((c) => c.name === "ravintio.security.events");
    expect(security).toEqual([{ name: "ravintio.security.events", value: 1, attributes: { "security.kind": "blocked-request" } }]);
  });
});

describe("req-028-telemetry: AC-3 no free text in any signal", () => {
  function noisyJourney(request: JourneyRequest): RawJourney {
    return {
      outcome: "completed",
      startUrl: request.startUrl,
      startedAt: "2027-01-01T00:00:00.000Z",
      finishedAt: "2027-01-01T00:00:01.000Z",
      environment: {
        browserName: "chromium",
        browserVersion: "0.0.0",
        viewport: VIEWPORT_SIZES[request.viewport],
        locale: "en-GB",
      },
      console: [{ level: "error", text: `${SENTENCE} ${EMAIL}` }],
      pageErrors: [`${SENTENCE} ${EMAIL}`],
      failedRequests: [],
      blockedRequests: [{ method: "GET", url: `https://cdn.other.example/u/${EMAIL}?q=the broken cart` }],
      screenshot: null,
    };
  }

  it("every attribute key is allowlisted and no value holds page text, a space or an email", async () => {
    const deps = { ...fakeDependencies(), journeys: new FakeJourneyRunner(noisyJourney) };
    const outcome = await runDiscovery(deps, { catalogue: catalogue(), correlationId: "corr-1" });
    expect(outcome.kind).toBe("observed");
    deps.models.queue(completedReply);
    await callModel(deps, modelCommand(`${SENTENCE} ${EMAIL}`));

    const { spans, counts, records } = deps.telemetry;
    expect(spans.length).toBeGreaterThan(0);
    expect(counts.length).toBeGreaterThan(0);
    expect(records.length).toBeGreaterThan(0);
    const bags = [...spans.flatMap((s) => [s.attributes, s.set]), ...counts.map((c) => c.attributes), ...records.map((r) => r.attributes)];
    const allowed: readonly string[] = TELEMETRY_ATTRIBUTE_KEYS;
    for (const [key, value] of bags.flatMap((bag) => Object.entries(bag))) {
      expect(allowed).toContain(key);
      if (typeof value !== "string") continue;
      expect(value).toMatch(VALUE_PATTERN);
      expect(value).not.toContain(" ");
      expect(value).not.toContain("example.com");
      expect(value).not.toContain("broken");
    }
  });
});

describe("req-028-telemetry: a span whose run throws", () => {
  it("stores the error class name as errorType and rethrows the same error", async () => {
    const telemetry = new RecordingTelemetry();
    const error = new RangeError(SENTENCE);

    await expect(
      telemetry.span("model.call", { "correlation.id": "corr-1" }, async () => {
        throw error;
      }),
    ).rejects.toBe(error);

    expect(telemetry.spans).toEqual([
      { name: "model.call", attributes: { "correlation.id": "corr-1" }, set: {}, errorType: "RangeError" },
    ]);
  });
});
