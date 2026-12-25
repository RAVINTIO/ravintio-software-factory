# Application - test coverage

| Test file | Covers |
|-----------|--------|
| `test/test-req-003-transition-use-case.test.ts` | Stale versions, idempotent replay, role denials, commit races, model metadata, store contract |
| `test/test-req-004-demo-walk.test.ts` | The demo walk in process and as a child process, a broken step, an empty walk, event times |
| `test/test-req-012-record-observation.test.ts` | Bounds, redaction, the screenshot digest, copied selection fields, and invalid commands |
| `test/test-req-013-run-discovery.test.ts` | Two runs, blocked-request events, the start URL, timeouts, and unsupported browsers |
| `test/test-req-016-candidate-signals.test.ts` | One Candidate and one stored signal for each signal, idempotency keys, and evidence references |
| `test/test-req-017-triage-run.test.ts` | Merge and promotion, rejection, refusals, the dedup key, the triage role, and decision fields |
| `test/test-req-020-model-call.test.ts` | Each outcome, the security event, the redacted request, the digest, the cost, and the latency |
| `test/test-req-024-fix-run.test.ts` | Each outcome, a Blocked reason from each stage, idempotency keys, reuse of an open pull request, error stages, and cleanup on every path |
| `test/test-req-027-worker-controls.test.ts` | Human controls and audit events, role denial, the step gate, checkpoints, failed steps, and replay |
| `test/test-req-028-telemetry.test.ts` | The attribute filter, the spans and metrics of each use case, and no free text in any signal |
| `test/test-req-030-step-credential-check.test.ts` | Refusal before any store call, the remote URL detail, and a clean step |
| `test/test-req-031-checkpoint-retention.test.ts` | Pruning, kept control events, the span and counter, refusals, day limits, and check order |
| `test/test-req-032-security-events.test.ts` | The redacted blocked-request URL and the list of event kinds |
| `test/test-req-034-operator-directory-check.test.ts` | Listed and unlisted operators in the three human-only actions, the denial reasons, and check order |
| `test/test-req-036-spend-limit.test.ts` | Spend under and at the limit, the denied record and counter, and invalid limits |
| `test/test-req-037-security-event-limit.test.ts` | Events under and at the limit, the suppressed counter, and the subject of each kind |
| `test/test-req-038-security-event-retention.test.ts` | Pruning, the age limits, denials and their events, and the counter |

Mutation score: 94.97 (break threshold 80). The survivors sit in demo fixture literals, `catalogue-check.ts`, equivalent guards in `discovery.ts`, unreachable guards in `triage.ts`, detail text in `model-call.ts`, and unreachable fallbacks in `fix-finding.ts`.
