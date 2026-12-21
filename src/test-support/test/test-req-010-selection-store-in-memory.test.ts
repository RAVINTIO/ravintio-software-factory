// req-010: the coverage selection store contract runs against the in-memory fake.
import { coverageSelectionStoreContract, InMemoryCoverageSelectionStore } from "../src/index.ts";

coverageSelectionStoreContract("InMemoryCoverageSelectionStore", async () => ({
  store: new InMemoryCoverageSelectionStore(),
}));
