// REGRESSION-CANDIDATE: covers the triage store contract run against the in-memory fake and fakeDependencies exposing triage, tagged for human review
import { describe, expect, it } from "vitest";
import { fakeDependencies, InMemoryTriageStore, triageStoreContract } from "../src/index.ts";

triageStoreContract("InMemoryTriageStore", async () => ({ store: new InMemoryTriageStore() }));

describe("req-017 fakeDependencies triage", () => {
  it("req-017 fakeDependencies exposes an in-memory triage store", async () => {
    const deps = fakeDependencies();

    expect(deps.triage).toBeInstanceOf(InMemoryTriageStore);
    await expect(deps.triage.register("k", "f-1", "o-1", "2026-01-01T00:00:00.000Z")).resolves.toEqual({
      primaryFindingId: "f-1",
      sightings: 1,
    });
  });

  it("req-017 each fakeDependencies call gets its own triage store", async () => {
    const a = fakeDependencies();
    const b = fakeDependencies();
    await a.triage.register("k", "f-1", "o-1", "2026-01-01T00:00:00.000Z");

    await expect(b.triage.register("k", "f-2", "o-2", "2026-01-01T00:00:00.000Z")).resolves.toEqual({
      primaryFindingId: "f-2",
      sightings: 1,
    });
  });
});
