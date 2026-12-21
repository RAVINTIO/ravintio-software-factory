# Domain - test coverage

| Test file | Covers |
|-----------|--------|
| `test/req-001-toolchain.test.ts` | Root toolchain pins, strict compiler flags, mutation thresholds, and the CI job |
| `test/test-req-002-finding-state-machine.test.ts` | Every listed transition, every unlisted pair, each rejection reason, check order, frozen events |
| `test/test-req-005-lease-policy.test.ts` | Grant, renewal, held, expiry boundaries, and invalid lease requests |
| `test/test-req-008-catalogue-validation.test.ts` | Every catalogue error code and path, frozen output, and the host check |
| `test/test-req-009-selection-policy.test.ts` | Scoring, staleness bounds, review dates, tie breaks, and the 20 ms limit for 4,500 combinations |

Mutation score: 94.19 (break threshold 90). The surviving mutants in `catalogue.ts` and `selection.ts` change nothing a caller can observe.
