// req-007: the shared store contracts run against the in-memory fakes.
import { findingStoreContract, InMemoryFindingStore, InMemoryLeaseStore, leaseStoreContract } from "../src/index.ts";

findingStoreContract("InMemoryFindingStore", async () => ({ store: new InMemoryFindingStore() }));

leaseStoreContract("InMemoryLeaseStore", async () => ({ store: new InMemoryLeaseStore() }));
