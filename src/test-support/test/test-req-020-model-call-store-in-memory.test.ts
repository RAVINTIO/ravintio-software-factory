// REGRESSION-CANDIDATE: covers the model call store contract on the in-memory fake, fakeDependencies exposing models and modelCalls, and the empty scripted queue failing with provider-error, tagged for human review
import { describe, expect, it } from "vitest";
import {
  fakeDependencies,
  InMemoryModelCallStore,
  modelCallStoreContract,
  ScriptedModelProvider,
} from "../src/index.ts";

modelCallStoreContract("InMemoryModelCallStore", async () => ({ store: new InMemoryModelCallStore() }));

const REQUEST = { modelId: "test-model", instructions: "be brief", untrusted: "text", maxOutputTokens: 100, timeoutMs: 1000 };

describe("req-020 fakeDependencies model gateway", () => {
  it("req-020 fakeDependencies exposes a scripted provider and an in-memory model call store", () => {
    const deps = fakeDependencies();

    expect(deps.models).toBeInstanceOf(ScriptedModelProvider);
    expect(deps.modelCalls).toBeInstanceOf(InMemoryModelCallStore);
  });

  it("req-020 each fakeDependencies call gets its own provider and store", () => {
    const a = fakeDependencies();
    const b = fakeDependencies();

    expect(a.models).not.toBe(b.models);
    expect(a.modelCalls).not.toBe(b.modelCalls);
  });

  it("req-020 an empty ScriptedModelProvider queue returns failed with provider-error and keeps the request", async () => {
    const provider = new ScriptedModelProvider();

    const response = await provider.complete(REQUEST);

    expect(response.kind).toBe("failed");
    if (response.kind === "failed") expect(response.category).toBe("provider-error");
    expect(provider.requests).toEqual([REQUEST]);
  });
});
