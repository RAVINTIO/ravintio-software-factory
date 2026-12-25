# Application - purpose

The application component applies domain decisions to stored findings. It is the only path that changes a finding.

- `recordCandidate` and `transitionFinding` check the idempotency key and the expected version.
- They report each `role-not-authorised` rejection to the security event sink.
- They commit the finding, its event, and the idempotency outcome in one step.
- `acquireLease` and `releaseLease` apply the domain lease rule through the `LeaseStore` port.
- `selectNextCoverage` asks the domain for the next coverage combination and records the selection.
- `recordObservation` redacts and bounds journey evidence, stores the screenshot by digest, and records the observation.
- `runDiscovery` selects a combination, runs it in Chromium, and reports each blocked request. It records one Candidate for each signal.
- `triageFinding` merges repeats under one dedup key and promotes, defers, or rejects by the domain triage policy.
- `callModel` guards one model call, calls the provider port, checks the output, and records the call. It denies a call once spend reaches the limit.
- `fixFinding` reproduces a Ready finding, asks for one fix, proves it with the check command, and opens one pull request.
- `controlWorker` pauses, drains, revokes, or resumes a worker for a human, with an audit event.
- `runWorkerStep` gates each step by the worker state and stores a checkpoint. `replayCheckpoint` reruns one for a human. The gate refuses a command that holds a credential.
- `pruneCheckpoints` removes old finished and failed checkpoints for a human, and keeps replay chains whole.
- It stores at most 100 security events for each subject in 60 minutes, and counts the rest.
- `pruneSecurityEvents` removes security events older than 90 days or more for a human.
- The human-only actions also need an actor id that the `OperatorDirectory` port lists.
- The use cases emit spans and metrics through the `Telemetry` port, with allowlisted attributes only.
- `checkCatalogueText` and `pnpm catalogue:check` report every error in a catalogue file.
- `runDemoWalk` and `src/demo.ts` walk one finding from Candidate to PrOpen.

It holds no transition rules of its own. Port adapters do all I/O except two command-line scripts. `src/demo.ts` writes to the console. `src/catalogue-check.ts` reads one file and writes to the console.
