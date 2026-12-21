# Application - purpose

The application component applies domain decisions to stored findings. It is the only path that changes a finding.

- `recordCandidate` and `transitionFinding` check the idempotency key and the expected version.
- They report each `role-not-authorised` rejection to the security event sink.
- They commit the finding, its event, and the idempotency outcome in one step.
- `runDemoWalk` and `src/demo.ts` walk one finding from Candidate to PrOpen.

It holds no transition rules of its own. Port adapters do all I/O except the console output of `src/demo.ts`.
