# Acceptance Evidence - 0000008-operations-and-observability

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. No package on the avoid list. The run adds `@opentelemetry/api` 1.10.0 at runtime and two SDK packages for tests |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 9 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16 and Chromium. 46 files, 1,424 tests, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 96.68 (break 90), application 95.09 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. `pnpm audit` reports 0 known vulnerabilities |

Self-corrections: 5.

- PostgreSQL was down at the first baseline start, so the baseline ran again.
- npm marks `@opentelemetry/sdk-trace-base` deprecated, so the plan moved to `@opentelemetry/sdk-trace` 3.2.0.
- REQ-029 named a provider and a reader that SDK 3.2.0 lacks.
- No test covered the worker step and control signals until the refactor pass added them.
- ADR-0024 claimed that no checkpoint stores a credential, wider than the code holds.

## Security

No critical or high finding. Overall risk low. S-006 (URLs in stored step commands) and S-008 (checkpoint growth) stay open for row 9.

## Execution

A scratch script ran the use cases on a real PostgreSQL worker store and the adapter on the SDK's in-memory exporters. Every criterion is `verified`. See `verification-report.md`.

## Docs edit pass

33 changed docs, 2 cycles, 5 fixes. Final `prose-check` exit 0.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-026 AC-1 | `src/domain/test/test-req-026-worker-control-policy.test.ts:34` |
| REQ-026 AC-2 | `src/domain/test/test-req-026-worker-control-policy.test.ts:61` |
| REQ-026 AC-3 | `src/domain/test/test-req-026-worker-control-policy.test.ts:72`, `:100` |
| REQ-027 AC-1 | `src/application/test/test-req-027-worker-controls.test.ts:111`, `:212` |
| REQ-027 AC-2 | `src/application/test/test-req-027-worker-controls.test.ts:241`, `:266`, `:368` |
| REQ-027 AC-3 | `src/application/test/test-req-027-worker-controls.test.ts:388`, `:407`, `:431` |
| REQ-027 stores | `src/adapters/test/test-req-027-worker-store-postgres.test.ts:74`, `:90` |
| REQ-028 AC-1 | `src/application/test/test-req-028-telemetry.test.ts:121`, `:133` |
| REQ-028 AC-2 | `src/application/test/test-req-028-telemetry.test.ts:152`, `:199`, `:235`, `:291`, `:351` |
| REQ-028 AC-3 | `src/application/test/test-req-028-telemetry.test.ts:396` |
| REQ-029 AC-1 | `src/observability/test/test-req-029-opentelemetry-adapter.test.ts:36`, `:53` |
| REQ-029 AC-2 | `src/observability/test/test-req-029-opentelemetry-adapter.test.ts:74`, `:96` |
| REQ-029 AC-3 | `src/observability/test/test-req-029-opentelemetry-adapter.test.ts:119` |
