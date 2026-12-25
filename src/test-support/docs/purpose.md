# Test support - purpose

The test-support component provides deterministic fakes for every application port. Tests and the demo use it. Production code does not.

- `InMemoryFindingStore`: version check and all-or-nothing commit. It stores copies.
- `FixedClock`: the first call returns the start time. Each later call adds one second.
- `SequentialIds`: `finding-1`, `finding-2`, and so on.
- `InMemoryLeaseStore`: the token compare-and-swap rule of `LeaseStore`. It stores copies.
- `InMemoryCoverageSelectionStore`: keeps every selection and returns the newest of each combination.
- `InMemoryEvidenceStore` and `InMemoryObservationStore`: keep copies, and follow the same digest and order rules as the adapters.
- `InMemoryFindingSignalStore`: keeps one signal for each finding and refuses a second.
- `InMemoryTriageStore`: sets the first finding of a key as its primary and counts distinct observations.
- `ScriptedModelProvider`: returns queued responses in order and keeps each request in `requests`. An empty queue returns `failed` with `provider-error`.
- `FakeFixWorkspaceFactory`: gives workspaces over a file map and answers checks from a queue. `failNext` makes the next `prepare` or `runCheck` throw.
- `FakePullRequestHost`: keeps pull requests by branch, numbered from 1. `seed` adds an open one, and `failNext` makes the next `findOpen` or `open` throw.
- `InMemoryModelCallStore`: keeps a copy of each model call and refuses a second call with the same id. `spentSince` sums their cost estimates.
- `InMemoryOperatorDirectory`: lists the ids that its constructor gets.
- `InMemoryWorkerStore`: keeps controls, control events, and checkpoints as copies, and applies a control only at the expected version. It prunes checkpoints and keeps replay chains.
- `RecordingTelemetry`: keeps each span with its attributes and error class, and each counter and histogram call.
- `FakeJourneyRunner`: returns a scripted raw journey with one blocked request by default.
- `faultyDependencies`: wraps each port so a planned throw or result fires on the nth call of one method.
- `HOSTILE_INPUTS`: prompt-injection texts, credential strings, and forged roles for the worker security suite.
- `exampleCatalogueText()` and `EXAMPLE_CATALOGUE_PATH`: the example catalogue in `fixtures/`.
- `RecordingSecuritySink`: keeps each security event in `events` with its subject. `recent(limit)` returns copies, newest first. `countSince` counts by subject, and `pruneBefore` removes older events.
- `fakeDependencies()`: a fake for every port, with the clock starting at `FIXED_TIME`, `2026-01-01T00:00:00.000Z`. Its directory lists `operator-1`, and an `operators` override replaces it.
