# Verification Report - 0000004-browser-evidence-capture

## What ran

- PostgreSQL 16.15 on `127.0.0.1:5433` with trust auth and no password.
- Chromium 1243 at the local Playwright path, set through `CHROMIUM_EXECUTABLE_PATH`.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `DATABASE_URL` and `REQUIRE_DATABASE=1`.
- A scratch script in `src/adapters/`. It ran `runDiscovery` twice with the real `PlaywrightJourneyRunner`, `PostgresObservationStore`, and `FileEvidenceStore` on a `p3obs` schema. A fixture page held an email, a thrown error, a 404 image with a `session` value, and a foreign script with a `token` value. Every host mapped to NOTFOUND, so no request left the machine.

The script dropped the `p3obs` schema. The agent deleted the script after the run.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-011 AC-1 secrets in headers and URLs disappear | Script call | verified | The three header values read `[REDACTED]`. The URL reads `https://shop.example.com/a?token=[REDACTED]&page=2`. The count is 5 |
| REQ-011 AC-2 secrets in text disappear | Script call | verified | `Bearer [REDACTED] [REDACTED:jwt] [REDACTED:email]` with a count of 3 |
| REQ-011 AC-3 clean input stays the same | Script call | verified | `plain text` with a count of 0 |
| REQ-012 AC-1 evidence stays inside its bounds | Script call to `recordObservation` | verified | 50 console lines, a 2,048-character error marked `truncated`, no artefact, and drop counts of 10 lines and 1 screenshot |
| REQ-012 AC-2 the store keeps redacted, hashed evidence | `observations` rows and the evidence folder | verified | The stored URLs read `session=[REDACTED]` and `token=[REDACTED]`. A text search of each row finds no secret or email. The one file name equals the SHA-256 of its bytes, which start with the PNG signature |
| REQ-012 AC-3 stores agree | Clean-clone suite | verified | 22 files and 869 tests pass. Both contracts run against the fakes, the temp folder, and PostgreSQL |
| REQ-012 digest guard | Script call `get("../etc/passwd")` | verified | The store rejects it with `invalid-digest` |
| REQ-013 AC-1 a journey captures evidence | Real Chromium run | verified | Outcome `completed` with the console error, the 404 request, the thrown error, and a 7,687-byte PNG |
| REQ-013 AC-2 foreign hosts never load | Real Chromium run | verified | `blockedRequests` lists the foreign script. No console line reads `evil ran` |
| REQ-013 AC-3 discovery records each run | Two `runDiscovery` calls | verified | Two rows for `checkout-guest` and `account-settings` on desktop Chromium. Each run recorded one `blocked-request` event with a redacted URL |
| REQ-013 CI installs Chromium | Clean-clone suite | verified | The toolchain test finds the install step before `pnpm check` in `ci.yml` |
