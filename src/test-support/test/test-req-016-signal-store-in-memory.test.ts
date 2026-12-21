// REGRESSION-CANDIDATE: covers the finding signal store contract run against the in-memory fake, tagged for human review
import { findingSignalStoreContract, InMemoryFindingSignalStore } from "../src/index.ts";

findingSignalStoreContract("InMemoryFindingSignalStore", async () => ({ store: new InMemoryFindingSignalStore() }));
