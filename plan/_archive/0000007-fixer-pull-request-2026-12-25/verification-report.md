# Verification Report - 0000007-fixer-pull-request

## What ran

- PostgreSQL 16 on `127.0.0.1:5433` with trust auth and no password.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `DATABASE_URL` and `REQUIRE_DATABASE=1`.
- A scratch script in `src/repository/` ran `fixFinding` end to end. It used these parts:
  - The real `GitFixWorkspaceFactory` on a local bare repository with a buggy `src/cart.js` and the check command `node --test src/`.
  - The real `GitHubPullRequestHost` against a local `node:http` server for `/repos/acme/shop/pulls`, with the token `test-token`.
  - The real `ClaudeModelProvider` and SDK against a local Messages API server, with the key `test-key` and the model id `test-model`.
  - PostgreSQL stores in a scratch schema for findings, leases, observations, signals, and model calls. A fake journey runner raised the seeded page error.
- A second run of `renderPullRequest` after the redaction fix, with a fake `ghp_` key and an email in the diagnosis.

The script dropped its schema. The agent deleted the script after the run. No request left the machine.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1 the change policy refuses bad changes with a reason | Script run, and the clean-clone suite | verified | A proposal for `.github/workflows/ci.yml` gave Blocked with `policy-blocked-path`. No branch reached the bare repository, and the host saw no POST. The proposal schema holds one source path only. The domain suite checks each code |
| Brief AC-2 the proof needs a fail, then a pass | Script run | verified | A test that passed without the fix gave Blocked with `proof-test-passes-without-fix`. No push and no POST. The happy path failed before the fix and passed after it |
| Brief AC-3 the body holds each section | Script run and the host request log | verified | The POST body held the eight headings and the Review sentence. After the fix, the fake `ghp_` key and the email became `[REDACTED:key]` and `[REDACTED:email]` |
| Brief AC-4 one pull request, or Blocked with a reason | Script runs | verified | The happy path gave `pr-open` with `reused: false`. The `fix/finding-1` branch diff held only `src/cart.js` and `src/cart.test.js`. The finding is PrOpen with `pr:{url}` in its event |
| Brief AC-5 a retry opens no second pull request | Script run with a host that answered 500 after it created the pull request | verified | The first run gave `error` at stage `host`, with the finding in InProgress. The retry gave `pr-open` with `reused: true`, with no model request, no clone, and no POST |
| Brief AC-6 the adapters work against local fakes | Script runs, and the clean-clone suite | verified | Six clones ran, and each folder was gone after its run. The host saw `Authorization: Bearer test-token` and `maintainer_can_modify: false` |
| Secrets stay out of records | A text scan of every table in the scratch schema | verified | No row held `test-token` or `test-key` |

No criterion is `not-verifiable`. No call to GitHub or the live Claude API ran, because the run holds no credential and the network allows no such host. The local servers stand in for them, as risk R-021 states.

## Defect found and fixed

The first run found a fake `ghp_` key from the model text in the pull request body. `redactText` covered only URLs, JWTs, bearer values, and emails. It now removes known provider key formats too (`src/domain/src/redaction.ts`). New tests cover each format, and the second run confirmed the fix.
