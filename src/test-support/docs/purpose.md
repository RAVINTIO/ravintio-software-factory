# Test support - purpose

The test-support component provides deterministic fakes for every application port. Tests and the demo use it. Production code does not.

- `InMemoryFindingStore`: version check and all-or-nothing commit. It stores copies.
- `FixedClock`: the n-th call returns the start time plus n seconds.
- `SequentialIds`: `finding-1`, `finding-2`, and so on.
- `RecordingSecuritySink`: keeps each security event in `events`.
- `fakeDependencies()`: all four fakes, with the clock at `2026-01-01T00:00:00.000Z`.
