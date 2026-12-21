// REGRESSION-CANDIDATE: covers the evidence store and observation store contracts run against the in-memory fakes, tagged for human review
import { evidenceStoreContract, InMemoryEvidenceStore, InMemoryObservationStore, observationStoreContract } from "../src/index.ts";

evidenceStoreContract("InMemoryEvidenceStore", async () => ({ store: new InMemoryEvidenceStore() }));

observationStoreContract("InMemoryObservationStore", async () => ({ store: new InMemoryObservationStore() }));
