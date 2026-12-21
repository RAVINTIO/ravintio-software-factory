# Verification Report - 0000006-model-gateway

## What ran

- PostgreSQL 16.15 on `127.0.0.1:5433` with trust auth and no password.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `DATABASE_URL` and `REQUIRE_DATABASE=1`.
- A scratch script in `src/adapters/` on a `p3mod` schema. It ran `callModel` ten times with the real `ClaudeModelProvider`, the real SDK, and `PostgresModelCallStore`.
- The provider pointed at a local `node:http` server that spoke the Messages API format. No request left the machine, and no live model ran.

The script dropped the `p3mod` schema. The agent deleted the script after the run.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1 the output check rejects bad text with paths | Script run of an extra-field reply, and the clean-clone suite | verified | The reply with a `note` field gave `rejected` with `malformed`. The domain suite checks each error code and path |
| Brief AC-2 the policy rejects overconfidence and keeps refusals | Script runs | verified | Confidence 0.95 gave `rejected` with `overconfident`. `refused: true` gave `refused` |
| Brief AC-3 the guard denies, rejects, and redacts | Script runs and the request log of the local server | verified | Role `triage` gave `denied` with one `denied-model-call` event. 201 characters gave `rejected` with `input-too-large`. Neither reached the server. The server saw `Bearer [REDACTED]` in the user message |
| Brief AC-4 each call has a full record | `model_calls` rows | verified | Nine rows hold prompt id and version, provider `claude`, the model id, tokens 1,234 and 567, cost `0.016276`, latency 1000, the outcome, and the failure category. No row holds the token or the key |
| Brief AC-5 stores agree | Clean-clone suite | verified | The model call contract runs against the fake and PostgreSQL |
| Brief AC-6 the adapter maps replies and errors | Script runs against the local server, and the clean-clone suite | verified | `stop_reason` `refusal` gave `refusal`. A 429 gave `rate-limited`, and a 401 gave `auth`. The server saw one POST to `/v1/messages` for each, with the key in the `authorization` header |
| Invalid command | Script run with a blank actor | verified | Outcome `invalid-command`. No row and no request |

No criterion is `not-verifiable`. A call to the live Claude API did not run, because the run holds no key and the network allows no such host. The local server stands in for it, as the design assumption states.
