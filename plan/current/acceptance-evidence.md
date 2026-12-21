# Acceptance Evidence - 0000006-model-gateway

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds `@anthropic-ai/sdk` 1.23.0, approved in the design. No library standards file lists it |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 9 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16 and Chromium. 36 files, 1,123 tests, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 96.53 (break 90), application 92.72 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. `pnpm audit` reports 0 known vulnerabilities |

Self-corrections: 0. No unit needed a rework.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-018 AC-1 | `src/domain/test/test-req-018-output-contract.test.ts:41` |
| REQ-018 AC-2 | `src/domain/test/test-req-018-output-contract.test.ts:132` |
| REQ-018 AC-3 | `src/domain/test/test-req-018-output-contract.test.ts:160` |
| REQ-019 AC-1 | `src/domain/test/test-req-019-request-guard.test.ts:40`, `:45`, `:50` |
| REQ-019 AC-2 | `src/domain/test/test-req-019-request-guard.test.ts:94` |
| REQ-019 AC-3 | `src/domain/test/test-req-019-request-guard.test.ts:138` |
| REQ-020 AC-1 | `src/application/test/test-req-020-model-call.test.ts:57` |
| REQ-020 AC-2 | `src/application/test/test-req-020-model-call.test.ts:91`, `:102`, `:113`, `:131` |
| REQ-020 AC-3 | `src/test-support/src/contracts.ts:716`, run by `src/test-support/test/test-req-020-model-call-store-in-memory.test.ts:10` and `src/adapters/test/test-req-020-model-call-store-postgres.test.ts:50` |
| REQ-021 AC-1 | `src/model-gateway/test/test-req-021-claude-adapter.test.ts:90` |
| REQ-021 AC-2 | `src/model-gateway/test/test-req-021-claude-adapter.test.ts:124` |
| REQ-021 AC-3 | `src/model-gateway/test/test-req-021-claude-adapter.test.ts:191` |

## Security

No critical or high finding. Overall risk is low. Two low findings stay accepted:

- The SDK reads `ANTHROPIC_BASE_URL` from the worker environment when the caller gives no `baseURL`.
- Pattern redaction misses a secret in an unknown format. The record keeps only a digest.

See `security-report.md`.

## Execution evidence

All 7 checks in `verification-report.md` read `verified`. The run used the real SDK and PostgreSQL against a local Messages API server:

- An accepted call stored tokens 1,234 and 567, cost `0.016276`, and latency 1000.
- Overconfident, extra-field, and refused replies gave their outcomes.
- A denied role and oversized input reached no server.
- The server saw only redacted text. No stored row holds the token or the key.

No criterion is `not-verifiable`. No live model call ran.

## Search evidence

No report named a missing program. No claim rests on documentation alone.

## Docs edit pass

31 changed docs. Two cycles made 13 fixes in 11 docs. Most corrected a claim against the code, such as the key header and the fields a denied call records. The final `prose-check.mjs` exit code is 0.
