// REGRESSION-CANDIDATE: covers the worker store contract on the in-memory fake, tagged for human review
// req-027: cases that workerStoreContract(name, factory: () => Promise<WorkerStore>) in ../src/contracts.ts must hold.
// - getControl of an unknown worker is undefined.
// - applyControl at expectedVersion 0 gives ok and creates version 1 with the event's `to` state and time.
// - applyControl at a stale version gives conflict and writes nothing: state, version and events unchanged.
// - controlEvents returns every field, oldest first, for that worker only.
// - startCheckpoint then getCheckpoint round-trips every field, including the nested step command.
// - getCheckpoint of an unknown id is undefined.
// - finishCheckpoint sets status, finishedAt, outcomeKind and errorType (finished and failed).
// - checkpoints(workerId, limit) gives newest first, honours the limit, and filters by worker.
import { workerStoreContract, InMemoryWorkerStore } from "../src/index.ts";

workerStoreContract("InMemoryWorkerStore", async () => new InMemoryWorkerStore());
