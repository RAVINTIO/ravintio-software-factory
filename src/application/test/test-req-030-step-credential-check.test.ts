import { describe, expect, it, vi } from "vitest";
import { runWorkerStep } from "../src/index.ts";
import type { WorkerStep } from "../src/index.ts";
import { parseCatalogue, type Catalogue } from "@ravintio/domain";
import { exampleCatalogueText, fakeDependencies } from "@ravintio/test-support";

type Deps = ReturnType<typeof fakeDependencies>;

const WORKER = "triage-worker";
const REFUSED = { kind: "invalid-command", detail: "the step command holds a credential" };
// Fake fixture: a repeated character, not a real credential.
const FAKE_BEARER = `Bearer ${"x".repeat(24)}`;

function exampleCatalogue(): Catalogue {
  const parsed = parseCatalogue(JSON.parse(exampleCatalogueText()));
  if (parsed.kind !== "valid") throw new Error("catalogue must be valid");
  return parsed.catalogue;
}

function discoveryStep(startRoute?: string): WorkerStep {
  const catalogue = exampleCatalogue();
  const entries =
    startRoute === undefined ? catalogue.entries : catalogue.entries.map((entry) => ({ ...entry, startRoute }));
  return { kind: "discovery", command: { catalogue: { ...catalogue, entries }, correlationId: "corr-disc" } };
}

function fixStep(remoteUrl: string, checkCommand: readonly string[] = ["pnpm", "test"]): WorkerStep {
  return {
    kind: "fix",
    command: {
      findingId: "finding-missing",
      actorId: "fixer-worker",
      correlationId: "corr-fix",
      catalogue: exampleCatalogue(),
      workspace: { remoteUrl, baseBranch: "main", checkCommand, checkTimeoutMs: 60_000 },
      contextPaths: ["src/cart.ts"],
      model: { modelId: "test-model", pricing: { inputPerMillionUsd: 4, outputPerMillionUsd: 20 }, spendLimit: { limitUsd: 100, windowHours: 24 } },
      leaseTtlSeconds: 600,
      journeyTimeoutMs: 5_000,
    },
  };
}

function run(deps: Deps, step: WorkerStep) {
  return runWorkerStep(deps, { workerId: WORKER, step, correlationId: "corr-step" });
}

describe("req-030-step-credential-check: AC-3 the gate refuses a step with a credential", () => {
  it("req-030 a discovery step whose start route holds ?token=x is refused before any store call or journey", async () => {
    const deps = fakeDependencies();
    const getControl = vi.spyOn(deps.workers, "getControl");

    await expect(run(deps, discoveryStep("/checkout?token=x"))).resolves.toEqual(REFUSED);

    expect(getControl).not.toHaveBeenCalled();
    await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toEqual([]);
    expect(deps.journeys.requests).toEqual([]);
  });

  it("req-030 a fix step whose check command holds a bearer value is refused before any store call", async () => {
    const deps = fakeDependencies();
    const getControl = vi.spyOn(deps.workers, "getControl");
    const getFinding = vi.spyOn(deps.store, "get");
    const step = fixStep("https://git.example/shop.git", ["curl", "-H", `Authorization: ${FAKE_BEARER}`]);

    await expect(run(deps, step)).resolves.toEqual(REFUSED);

    expect(getControl).not.toHaveBeenCalled();
    expect(getFinding).not.toHaveBeenCalled();
    await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toEqual([]);
  });

  it("req-030 a remote URL with user info keeps the feature 8 detail", async () => {
    const deps = fakeDependencies();

    await expect(run(deps, fixStep("https://test-user:test-password@git.example/shop.git"))).resolves.toEqual({
      kind: "invalid-command",
      detail: "workspace.remoteUrl must not carry a user name or password",
    });
    await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toEqual([]);
  });

  it("req-030 a clean step still runs and stores a checkpoint", async () => {
    const deps = fakeDependencies();

    await expect(run(deps, discoveryStep())).resolves.toMatchObject({ kind: "ran" });

    await expect(deps.workers.checkpoints(WORKER, 10)).resolves.toHaveLength(1);
    expect(deps.journeys.requests).toHaveLength(1);
  });
});
