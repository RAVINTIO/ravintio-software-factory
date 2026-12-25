// REGRESSION-CANDIDATE: covers the model call spend contract on the in-memory fake, tagged for human review
import { InMemoryModelCallStore } from "../src/index.ts";
import { modelCallSpendContract } from "../src/spend-contract.ts";

modelCallSpendContract("InMemoryModelCallStore", async () => ({ store: new InMemoryModelCallStore() }));
