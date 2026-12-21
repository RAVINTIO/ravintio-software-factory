// REGRESSION-CANDIDATE: covers recordObservation bounding, redaction, screenshot hashing and storage, the copied selection fields, and invalid-command rejection, tagged for human review
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { recordObservation, selectNextCoverage } from "@ravintio/application";
import type { RecordObservationCommand } from "@ravintio/application";
import { parseCatalogue, type Catalogue } from "@ravintio/domain";
import { exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

const STARTED_AT = "2027-01-01T00:00:00.000Z";
const FINISHED_AT = "2027-01-01T00:00:04.000Z";

function exampleCatalogue(): Catalogue {
  const parsed = parseCatalogue(JSON.parse(exampleCatalogueText()));
  if (parsed.kind !== "valid") throw new Error("example catalogue must be valid");
  return parsed.catalogue;
}

// A real coverage selection, produced by the req-010 use case in its own dependencies.
async function selectionFromCatalogue() {
  const outcome = await selectNextCoverage(
    { ...fakeDependencies(), clock: { now: () => STARTED_AT } },
    { catalogue: exampleCatalogue(), correlationId: "corr-select" },
  );
  if (outcome.kind !== "selected") throw new Error("expected a selection");
  return outcome.selection;
}

function commandWith(
  selection: Awaited<ReturnType<typeof selectionFromCatalogue>>,
  overrides: Partial<RecordObservationCommand["raw"]> = {},
  correlationId = "corr-observe",
): RecordObservationCommand {
  return {
    selection,
    correlationId,
    raw: {
      outcome: "completed",
      startUrl: "https://shop.example.com/checkout",
      startedAt: STARTED_AT,
      finishedAt: FINISHED_AT,
      environment: {
        browserName: "chromium",
        browserVersion: "126.0.6478.61",
        viewport: { width: 1440, height: 900 },
        locale: "en-US",
      },
      console: [],
      pageErrors: [],
      failedRequests: [],
      blockedRequests: [],
      screenshot: null,
      ...overrides,
    },
  };
}

const sha256Hex = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

describe("req-012 record-observation: AC-1 evidence stays inside its bounds", () => {
  it("req-012 60 console lines, a 3,000-character error and a 2,500,000-byte screenshot give 50 lines, a cut error, no artefacts and the drop counts", async () => {
    const deps = fakeDependencies();
    const selection = await selectionFromCatalogue();
    const command = commandWith(
      selection,
      {
        console: Array.from({ length: 60 }, (_, index) => ({ level: "error", text: `line ${index}` })),
        pageErrors: ["e".repeat(3000)],
        screenshot: new Uint8Array(2_500_000),
      },
    );

    const outcome = await recordObservation(deps, command);

    expect(outcome.kind).toBe("recorded");
    if (outcome.kind !== "recorded") throw new Error("expected recorded");
    const { observation } = outcome;
    expect(observation.evidence.console).toHaveLength(50);
    expect(observation.evidence.console[0]).toMatchObject({ text: "line 0", truncated: false });
    expect(observation.evidence.pageErrors).toEqual([{ message: "e".repeat(2048), truncated: true }]);
    expect(observation.artefacts).toEqual([]);
    expect(observation.dropped).toEqual({
      console: 10,
      pageErrors: 0,
      failedRequests: 0,
      blockedRequests: 0,
      screenshots: 1,
    });
  });
});

describe("req-012 record-observation: AC-2 the store keeps redacted, hashed evidence", () => {
  it("req-012 a token in a failed request URL is stored as [REDACTED] and the 10-byte screenshot is stored by its SHA-256 digest", async () => {
    const deps = fakeDependencies();
    const selection = await selectionFromCatalogue();
    const screenshot = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const command = commandWith(selection, {
      failedRequests: [{ method: "GET", url: "https://shop.example.com/cart?token=abc", status: 500 }],
      screenshot,
    });

    const outcome = await recordObservation(deps, command);

    if (outcome.kind !== "recorded") throw new Error("expected recorded");
    const { observation } = outcome;
    const storedUrl = observation.evidence.failedRequests[0]?.url ?? "";
    expect(storedUrl).toContain("token=[REDACTED]");
    expect(storedUrl).not.toContain("abc");
    const digest = sha256Hex(screenshot);
    expect(observation.artefacts).toEqual([
      { kind: "screenshot", sha256: digest, bytes: 10, mediaType: "image/png" },
    ]);
    await expect(deps.evidence.get(digest)).resolves.toEqual(screenshot);
  });
});

describe("req-012 record-observation: AC-3 redaction counts and text", () => {
  it("req-012 the redactions total sums the console email, the failed request token and the blocked request key", async () => {
    const deps = fakeDependencies();
    const selection = await selectionFromCatalogue();
    const command = commandWith(selection, {
      console: [{ level: "log", text: "contact jane@example.com now" }],
      failedRequests: [{ method: "GET", url: "https://shop.example.com/cart?token=abc", status: 500 }],
      blockedRequests: [{ method: "GET", url: "https://cdn.example.net/a.js?code=9" }],
    });

    const outcome = await recordObservation(deps, command);

    if (outcome.kind !== "recorded") throw new Error("expected recorded");
    expect(outcome.observation.redactions).toBe(3);
  });

  it("req-012 an email address in console text is stored as [REDACTED:email]", async () => {
    const deps = fakeDependencies();
    const selection = await selectionFromCatalogue();
    const command = commandWith(selection, {
      console: [{ level: "log", text: "contact jane@example.com now" }],
    });

    const outcome = await recordObservation(deps, command);

    if (outcome.kind !== "recorded") throw new Error("expected recorded");
    expect(outcome.observation.evidence.console[0]?.text).toBe("contact [REDACTED:email] now");
    expect(JSON.stringify(outcome.observation)).not.toContain("jane@example.com");
  });
});

describe("req-012 record-observation: AC-4 the observation copies the selection and is stored", () => {
  it("req-012 the observation copies the selection fields, the correlation id and the raw journey, and is stored under its id", async () => {
    const deps = fakeDependencies();
    const selection = await selectionFromCatalogue();

    const outcome = await recordObservation(deps, commandWith(selection));

    if (outcome.kind !== "recorded") throw new Error("expected recorded");
    const { observation } = outcome;
    expect(observation).toMatchObject({
      selectionId: selection.id,
      entryId: selection.entryId,
      viewport: selection.viewport,
      browser: selection.browser,
      catalogueVersion: selection.catalogueVersion,
      startUrl: "https://shop.example.com/checkout",
      outcome: "completed",
      startedAt: STARTED_AT,
      finishedAt: FINISHED_AT,
      correlationId: "corr-observe",
      redactions: 0,
    });
    expect(observation.id).toMatch(/^finding-\d+$/);
    await expect(deps.observations.get(observation.id)).resolves.toEqual(observation);
  });
});

describe("req-012 record-observation: AC-5 invalid commands are refused and nothing is recorded", () => {
  it.each(["", "   "])("req-012 a blank correlation id %j gives invalid-command and records nothing", async (blank) => {
    const deps = fakeDependencies();
    const selection = await selectionFromCatalogue();

    const outcome = await recordObservation(deps, commandWith(selection, {}, blank));

    expect(outcome.kind).toBe("invalid-command");
    await expect(deps.observations.recent(10)).resolves.toEqual([]);
  });

  it("req-012 a finishedAt before startedAt gives invalid-command and records nothing", async () => {
    const deps = fakeDependencies();
    const selection = await selectionFromCatalogue();

    const outcome = await recordObservation(
      deps,
      commandWith(selection, { startedAt: FINISHED_AT, finishedAt: STARTED_AT }),
    );

    expect(outcome.kind).toBe("invalid-command");
    await expect(deps.observations.recent(10)).resolves.toEqual([]);
  });

  it("req-012 a blank correlation id is refused with the blank-correlation detail", async () => {
    const selection = await selectionFromCatalogue();

    const outcome = await recordObservation(fakeDependencies(), commandWith(selection, {}, "  "));

    expect(outcome).toEqual({ kind: "invalid-command", detail: "correlationId must not be blank" });
  });

  it("req-012 a finishedAt before startedAt is refused with the ordering detail", async () => {
    const selection = await selectionFromCatalogue();

    const outcome = await recordObservation(
      fakeDependencies(),
      commandWith(selection, { startedAt: FINISHED_AT, finishedAt: STARTED_AT }),
    );

    expect(outcome).toEqual({ kind: "invalid-command", detail: "finishedAt must not be before startedAt" });
  });

  it("req-012 a finishedAt equal to startedAt is accepted as recorded", async () => {
    const selection = await selectionFromCatalogue();

    const outcome = await recordObservation(
      fakeDependencies(),
      commandWith(selection, { startedAt: STARTED_AT, finishedAt: STARTED_AT }),
    );

    expect(outcome.kind).toBe("recorded");
  });

  it("req-012 an unparseable startedAt or finishedAt is refused and records nothing", async () => {
    const selection = await selectionFromCatalogue();
    for (const times of [
      { startedAt: "not a time", finishedAt: STARTED_AT },
      { startedAt: STARTED_AT, finishedAt: "not a time" },
    ]) {
      const deps = fakeDependencies();
      const outcome = await recordObservation(deps, commandWith(selection, times));
      expect(outcome).toEqual({
        kind: "invalid-command",
        detail: "startedAt and finishedAt must be ISO-8601 timestamps",
      });
      await expect(deps.observations.recent(10)).resolves.toEqual([]);
    }
  });
});
