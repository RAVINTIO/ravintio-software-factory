# Domain - test coverage

| Test file | Covers |
|-----------|--------|
| `test/req-001-toolchain.test.ts` | Root toolchain pins, strict compiler flags, mutation thresholds, and the CI job |
| `test/test-req-002-finding-state-machine.test.ts` | Every listed transition, every unlisted pair, each rejection reason, check order, frozen events |
| `test/test-req-005-lease-policy.test.ts` | Grant, renewal, held, expiry boundaries, and invalid lease requests |
| `test/test-req-008-catalogue-validation.test.ts` | Every catalogue error code and path, frozen output, and the host check |
| `test/test-req-009-selection-policy.test.ts` | Scoring, staleness bounds, review dates, tie breaks, and the 20 ms limit for 4,500 combinations |
| `test/test-req-011-redaction-rules.test.ts` | Each header, URL, fragment, and text rule, counts, and unchanged input |
| `test/test-req-012-evidence-bounds.test.ts` | Each limit at and past its edge, drop counts, and frozen output |
| `test/test-req-013-viewport-sizes.test.ts` | The size of each viewport |
| `test/test-req-014-signals-and-keys.test.ts` | Each signal category, order and cap, route and message rules, and the key basis |
| `test/test-req-015-triage-policy.test.ts` | Each severity, confidence step, reject reason, promote threshold, and the policy version |
| `test/test-req-018-output-contract.test.ts` | Each output error code and path, error order, frozen values, and each policy outcome |
| `test/test-req-019-request-guard.test.ts` | Role denial, redaction before the size check, the cost rounding, and each prompt problem code |
| `test/test-req-022-fix-policy.test.ts` | Each change problem and path, blocked names, test endings, line counts, each proof outcome, and the branch name |
| `test/test-req-023-pull-request-body.test.ts` | Heading order, each section, redaction, broken mentions, the title and body cuts, and frozen output |
| `test/test-req-026-worker-control-policy.test.ts` | Every state and command pair, the step-start rule, and the two guards |
| `test/test-req-030-has-credential.test.ts` | Each credential kind, safe text, and the same answer on a second call |
| `test/test-req-035-parse-operator-directory.test.ts` | A valid directory, each problem code, and the list of every problem |
| `test/test-req-036-spend-limit.test.ts` | Each limit range edge and the spend decision |

Mutation score: 96.45 (break threshold 90). The surviving mutants in `fix-policy.ts`, `catalogue.ts`, `selection.ts`, `triage-policy.ts`, `model-output.ts`, `model-request.ts`, and `fix-policy.ts` change nothing a caller can observe.
