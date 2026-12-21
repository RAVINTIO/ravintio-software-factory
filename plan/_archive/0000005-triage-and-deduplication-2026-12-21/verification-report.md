# Verification Report - 0000005-triage-and-deduplication

## What ran

- PostgreSQL 16.15 on `127.0.0.1:5433` with trust auth and no password.
- Chromium 1243 at the local Playwright path, set through `CHROMIUM_EXECUTABLE_PATH`.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `DATABASE_URL` and `REQUIRE_DATABASE=1`.
- A scratch script in `src/adapters/` on a `p3tri` schema. It ran `runDiscovery` three times with the real `PlaywrightJourneyRunner` and every PostgreSQL store. Then it ran `triageFinding` on each Candidate.
- The catalogue held two entries. `checkout-defect` served a page that threw `Order 12345 failed for 'alice'` and loaded a missing image. `quiet-page` served a clean page. Every host mapped to NOTFOUND, so no request left the machine.

The script dropped the `p3tri` schema and its evidence folder. The agent deleted the script after the run.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-014 AC-1 evidence becomes signals | Real Chromium run | verified | Each defect run gave one `page-error` and one `client-error` with `status 404` |
| REQ-014 AC-2 the cap holds | Script call to `extractSignals` with 25 console errors | verified | 20 signals and `dropped` 5 |
| REQ-014 AC-3 two runs of one defect share a key basis | Script call, and `dedup_keys` rows | verified | Two messages with other numbers and names gave one basis, `dedup/v1\|e\|page-error\|/order/:n\|order <n> failed for <str>`. The two live runs shared two keys of 64 hex characters |
| REQ-015 AC-1 a repeated high-severity signal promotes | `triage_decisions` rows | verified | The page error deferred at 1 sighting, then promoted with `severity-threshold-met` at 2 |
| REQ-015 AC-2 a medium signal waits for three sightings and traffic | `triage_decisions` rows | verified | The 404 stayed `deferred` with `below-threshold` at 2 sightings on medium traffic |
| REQ-015 AC-3 missing information rejects | Triage against a catalogue without the entry | verified | Decision `rejected` with `unknown-entry` and a null primary |
| REQ-016 AC-1 each signal becomes a Candidate | `findings`, `finding_signals`, and `transition_events` rows | verified | Four Candidates with four signals. Each event has the `discovery` role and an `observation:{id}` reference |
| REQ-016 AC-2 a quiet run creates nothing | Second `runDiscovery` call on `quiet-page` | verified | Outcome `completed` with 0 candidates |
| REQ-016 AC-3 stores agree | Clean-clone suite | verified | The signal contract runs against the fake and PostgreSQL |
| REQ-017 AC-1 a repeat merges and promotes the primary | `findings` states and `triage_decisions` rows | verified | Two Duplicates with `duplicate-of:{primary}`. One Ready primary with a `triage` event and its observation reference. One deferred primary stays Triaging |
| REQ-017 AC-2 rejection keeps its reason | Rejection row | verified | `rejected`, `unknown-entry`, `primary_finding_id` null |
| REQ-017 AC-3 stores agree | Clean-clone suite | verified | The triage contract, with 10 concurrent registers, runs against the fake and PostgreSQL |
| REQ-017 repeat triage | Second `triageFinding` on the Ready primary | verified | Outcome `not-candidate` with state `Ready` |

No criterion is `not-verifiable`.
