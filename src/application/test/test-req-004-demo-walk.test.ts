// REGRESSION-CANDIDATE: covers the end-to-end demo walk from Candidate to PrOpen, its JSON audit trail, exit codes and rejection reporting, tagged for human review
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DEMO_STEPS, runDemoWalk, type DemoStep } from "@ravintio/application";
import { fakeDependencies } from "@ravintio/test-support";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const parseLines = (lines: readonly string[]): Array<Record<string, unknown>> =>
  lines.map((line) => JSON.parse(line) as Record<string, unknown>);

describe("req-004-demo-walk: AC-1a demo prints the full walk", () => {
  it("returns exit code 0 with five event lines from Candidate to PrOpen", async () => {
    const result = await runDemoWalk(fakeDependencies());

    expect(result.exitCode).toBe(0);
    expect(result.lines).toHaveLength(5);

    const events = parseLines(result.lines);
    expect(events.map((event) => event.toState)).toEqual([
      "Candidate",
      "Triaging",
      "Ready",
      "InProgress",
      "PrOpen",
    ]);
  });

  it("numbers the events 1 to 5 in order", async () => {
    const result = await runDemoWalk(fakeDependencies());

    const events = parseLines(result.lines);
    expect(events.map((event) => event.sequence)).toEqual([1, 2, 3, 4, 5]);
  });

  it("prints every event field on every line", async () => {
    const result = await runDemoWalk(fakeDependencies());

    for (const event of parseLines(result.lines)) {
      expect(event).toHaveProperty("findingId");
      expect(event).toHaveProperty("actorId");
      expect(event).toHaveProperty("role");
      expect(event).toHaveProperty("occurredAt");
      expect(event).toHaveProperty("correlationId");
      expect(event).toHaveProperty("reason");
      expect(event).toHaveProperty("policyDecision");
      expect(event).toHaveProperty("evidenceRefs");
    }
  });

  it("shares one correlationId across all five lines", async () => {
    const result = await runDemoWalk(fakeDependencies());

    const correlationIds = new Set(parseLines(result.lines).map((event) => event.correlationId));
    expect(correlationIds.size).toBe(1);
  });
});

describe("req-004-demo-walk: AC-1b demo command runs as a process", () => {
  it("exits 0 and prints five non-empty JSON lines ending at PrOpen", () => {
    const child = spawnSync(process.execPath, ["src/demo.ts"], {
      cwd: packageRoot,
      encoding: "utf8",
    });

    expect(child.status).toBe(0);

    const lines = child.stdout.split("\n").filter((line) => line.trim() !== "");
    expect(lines).toHaveLength(5);

    const last = JSON.parse(lines[lines.length - 1] as string) as Record<string, unknown>;
    expect(last.toState).toBe("PrOpen");
  });
});

describe("req-004-demo-walk: AC-2 demo fails on a broken step", () => {
  it("returns exit code 1 and the rejection reason when step 3 uses the wrong role", async () => {
    const broken: DemoStep[] = DEMO_STEPS.map((step, index) =>
      index === 2 ? { ...step, role: "triage" as const } : step,
    );

    const result = await runDemoWalk(fakeDependencies(), broken);

    expect(result.exitCode).toBe(1);

    const last = JSON.parse(result.lines[result.lines.length - 1] as string) as Record<string, unknown>;
    expect(last).toMatchObject({
      error: { kind: "rejected", reason: "role-not-authorised" },
    });
  });

  it("prints the three events before the broken step, then the error line", async () => {
    const broken: DemoStep[] = DEMO_STEPS.map((step, index) =>
      index === 2 ? { ...step, role: "triage" as const } : step,
    );

    const result = await runDemoWalk(fakeDependencies(), broken);

    expect(result.lines).toHaveLength(4);
    const events = parseLines(result.lines.slice(0, 3));
    expect(events.map((event) => event.toState)).toEqual(["Candidate", "Triaging", "Ready"]);
  });

  it("leaves exactly three events in the store after the broken step", async () => {
    const deps = fakeDependencies();
    const broken: DemoStep[] = DEMO_STEPS.map((step, index) =>
      index === 2 ? { ...step, role: "triage" as const } : step,
    );

    const result = await runDemoWalk(deps, broken);

    const findingId = (JSON.parse(result.lines[0] as string) as { findingId: string }).findingId;
    await expect(deps.store.events(findingId)).resolves.toHaveLength(3);
  });

  it("returns exit code 0 with only the Candidate line when the steps array is empty", async () => {
    const result = await runDemoWalk(fakeDependencies(), []);

    expect(result.exitCode).toBe(0);
    expect(result.lines).toHaveLength(1);
    expect(JSON.parse(result.lines[0] as string)).toMatchObject({ toState: "Candidate", sequence: 1 });
  });
});

describe("req-004-demo-walk: event order in time", () => {
  it("stamps each demo event one second after the one before", async () => {
    const { runDemoWalk } = await import("@ravintio/application");
    const { fakeDependencies } = await import("@ravintio/test-support");
    const result = await runDemoWalk(fakeDependencies());
    const times = result.lines.map((line) => (JSON.parse(line) as { occurredAt: string }).occurredAt);
    expect(times).toEqual([
      "2026-01-01T00:00:00.000Z",
      "2026-01-01T00:00:01.000Z",
      "2026-01-01T00:00:02.000Z",
      "2026-01-01T00:00:03.000Z",
      "2026-01-01T00:00:04.000Z",
    ]);
  });
});
