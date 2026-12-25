# Domain - interface contract

Import from `@ravintio/domain`.

| Export | Kind | Contract |
|--------|------|----------|
| `FINDING_STATES`, `ROLES` | constant | Frozen lists of the ten states and four roles |
| `POLICY_DECISION` | constant | `transition-table/v1`, stamped on every event |
| `TRANSITIONS` | constant | Frozen list of 11 `TransitionRule` rows |
| `createCandidate(request)` | function | Returns `accepted` with a finding at version 1 and event sequence 1, or `rejected` |
| `decideTransition(finding, request)` | function | Returns `accepted` with version plus 1, or `rejected`. Never changes its input |
| `MAX_LEASE_SECONDS` | constant | 3600, the longest lease a request may ask for |
| `decideLease(existing, request)` | function | Returns `granted`, `held`, or `rejected`. See the lease rules below |
| `isLeaseLive(lease, now)` | function | True while `expiresAt` is later than `now` |
| `parseCatalogue(input)` | function | Returns `valid` with a frozen catalogue, or `invalid` with every error as a path and a code |
| `isHostAllowed(entry, url)` | function | True only for an HTTPS URL on a listed host with no user name or password |
| `selectCoverage(catalogue, latest, now)` | function | Returns `selected` with a frozen rationale, or `none` with `no-live-entries` |
| `MAX_STALENESS_HOURS` | constant | 168, the cap on staleness |
| `VIEWPORT_SIZES` | constant | Frozen pixel size of each viewport |
| `redactText(text)`, `redactUrl(url)`, `redactHeaders(headers)` | function | Return `{ value, redactions }`. See the redaction rules below |
| `hasCredential(text)` | function | True when the text holds a credential. See the credential rule below |
| `boundEvidence(raw, limits)` | function | Cuts lists and texts to the limits and drops an oversized screenshot. The result lists what it dropped |
| `DEFAULT_EVIDENCE_LIMITS` | constant | 50 items per list, 2,048 characters per text, 2,000,000 screenshot bytes |
| `JOURNEY_OUTCOMES` | constant | `completed`, `timeout`, `navigation-failed`, `page-crashed`, and `unsupported-browser` |

## Rejection order

1. `missing-actor`: blank actor id.
2. `missing-correlation`: blank correlation id.
3. `missing-reason`: blank reason.
4. `unknown-transition`: the pair is not in `TRANSITIONS`.
5. `role-not-authorised`: the rule names another role.
6. `missing-evidence`: Ready or PrOpen with no evidence reference.

`createCandidate` runs checks 1 to 3, then requires the discovery role.

## Events

Each event holds `findingId`, `sequence`, `actorId`, `role`, `occurredAt`, `correlationId`, `fromState`, `toState`, `reason`, `policyDecision`, and `evidenceRefs`. It holds `model` only when the request carries one. The event, its evidence list, its model, and the returned finding are frozen.

## Lease rules

1. A blank holder gives `rejected` with `missing-holder`.
2. A ttl that is not an integer from 1 to 3600 gives `rejected` with `invalid-ttl`.
3. A live lease of another holder gives `held` with that holder and its expiry.
4. A live lease of the same holder renews. It keeps its token and `acquiredAt`.
5. With no lease, or an expired one, the requester gets a new lease with the request token.

A granted lease is frozen.

## Selection rule

1. Entries whose `reviewBy` date has passed never run. The rationale lists them under `skippedForReview`.
2. Each live entry, viewport, and browser forms one combination.
3. Low, medium, and high count 1, 2, and 3. Priority points are 10 times the sum of the risk, traffic, and business levels.
4. Staleness is the whole hours since the latest selection, capped at 168. A combination that never ran gets 168.
5. The score is priority points plus staleness.
6. The highest score wins. Ties break by entry id, viewport, and browser in ascending order.

## Redaction rules

1. A listed credential header keeps its name. Its value becomes `[REDACTED]`.
2. A URL loses its user name and password.
3. A query or fragment value whose name holds a secret word becomes `[REDACTED]`.
4. Text loses bearer values, JWTs, known provider keys, and emails. A provider key is a GitHub, Anthropic, OpenAI, AWS, or Slack token format. The URL rule applies to each URL in the text.
5. A route with no scheme or host loses each secret query value, as rule 3 sets. The route starts the text, or follows white space or a double quote.
6. Each removal adds 1 to `redactions`. No function changes its input.

## Credential rule

`hasCredential(text)` is pure and returns true when the text holds any of these:

- A JWT, a bearer value, or a provider key, by the redaction patterns.
- An `http` or `https` URL with a user name or a password.
- An `http` or `https` URL with a secret word in a query parameter name.
- A route with a secret word in a query parameter name. The route starts the text, or follows white space or a double quote.

It returns false for an email address and for text with none of these.

## Signal rules

1. `extractSignals` reads the outcome first, then page errors, failed requests, and console errors. It keeps at most 20 signals and counts the rest in `dropped`.
2. A status from 500 to 599 is `server-error`, 400 to 499 is `client-error`, and 0 is `request-failure`.
3. A console error that starts with `Failed to load resource:` gives no signal.
4. `normaliseRoute` keeps the lower-case path without a trailing slash. It replaces digit, UUID, and hex segments with `:n`, `:uuid`, and `:hex`. A URL that does not parse gives `:invalid`.
5. `normaliseMessage` replaces URLs, UUIDs, hex runs, quoted strings, and numbers. It lower-cases the text, collapses spaces, and cuts it at 200 characters. `normaliseSignal` applies it to page errors and console errors only.
6. `dedupBasis` returns `dedup/v1|{entryId}|{category}|{route}|{message}`.

## Triage policy v1

1. A missing entry gives `reject` with `unknown-entry`. An empty page or console message gives `reject` with `empty-message`.
2. A page crash is critical. A navigation failure, page error, or server error is high. Every other category is medium.
3. A critical or high signal with 2 or more sightings gives `promote` with `severity-threshold-met`.
4. A medium signal with 3 or more sightings on medium or high traffic gives `promote` with `repeat-threshold-met`.
5. Every other signal gives `defer` with `below-threshold`.
6. Confidence is low for 1 sighting, medium for 2, and high for 3 or more. Each verdict carries `triage-policy/v1`.

## Model output contract

1. `checkOutput(schema, text)` parses the text as JSON. Text that does not parse, such as a fenced block, gives `not-json`. A value that is not an object gives `not-object`.
2. The check tests each schema field for its type, enum, length, range, and item count. A key outside the schema gives `extra-field`. The check lists every error with its path.
3. A valid value comes back as a frozen copy.
4. `checkOutputPolicy(prompt, text)` gives `accepted`, `refused` when the refusal field is true, or `rejected`. The rejection reason is `incomplete` when every error is `missing-field`, and `malformed` otherwise.
5. A confidence above the prompt's cap gives `rejected` with `overconfident`.

## Model request guard

1. `guardModelRequest(prompt, role, text)` gives `denied` with `role-not-allowed` for a role outside the prompt's list.
2. It redacts the text with `redactText` first. Redacted text over `maxInputChars` gives `rejected` with `input-too-large`. The guard never truncates.
3. `estimateCost(usage, pricing)` takes prices per million tokens and rounds to 6 decimal places.
4. `checkPromptDefinition(prompt)` lists `blank-field`, `no-roles`, `limit-out-of-range`, `bad-refusal-field`, and `bad-confidence-field` problems with their paths.

## Change policy

`FIX_PROPOSAL_PROMPT` is `fix-proposal` v1 for the `fixer` role. It asks for these fields:

- The path and whole new text of one existing source file.
- The path and whole text of one test file.
- A diagnosis, a risk, and an uncertainty.
- A `refused` flag and a confidence capped at 0.9.

`checkChangeSet(change, originals)` lists every problem with its path:

1. `bad-path` for an empty or absolute path, or a path with a backslash or a NUL character. A path with an empty, `.`, or `..` segment also gives it.
2. `blocked-path` for a path under `.git/` or `.github/`, or a `package.json` or lock file. A file name that starts with `.env` also gives it.
3. `not-a-test-path` for a test path without a `.test.ts`, `.test.js`, `.spec.ts`, or `.spec.js` ending. `test-as-source` for a source path with one.
4. `same-path` when both paths are equal.
5. `source-missing` when the source file has no text. `no-source-change` when the new source equals the old.
6. `too-many-changed-lines` when the source and test changes exceed `MAX_CHANGED_LINES`, 300.

`countChangedLines(before, after)` counts added and removed lines by a longest common subsequence.

## Regression proof

`decideRegressionProof(before, after)` gives `proven` only when the test fails without the fix and passes with it. Otherwise it gives `not-proven` with `check-timed-out`, `test-passes-without-fix`, or `test-fails-with-fix`, in that order.

`fixBranchName(findingId)` gives `fix/{findingId}` with each character outside letters, digits, `.`, `_`, and `-` replaced by `-`.

## Pull request text

`renderPullRequest(input)` gives a title of at most 120 characters and a body under eight headings: Finding, Evidence, Diagnosis, Change, Tests, Risk, Uncertainty, and Review.

- It runs `redactText` on the model text and breaks each `@` with a zero-width space, so no mention reaches a person.
- A body over 60,000 characters ends with the line `(cut at 60000 characters)`.
- The Review section states that a human must review and merge the pull request.

## Worker control

| Export | Contract |
|--------|----------|
| `WORKER_STATES`, `WORKER_COMMANDS`, `WORKER_CONTROL_REFUSALS` | The names of the states, commands, and refusal reasons |
| `decideWorkerControl(state, command)` | Returns `applied` with `from` and `to`, or `refused` with a reason |
| `mayStartStep(state)` | True for `running` only |
| `isWorkerState`, `isWorkerCommand` | Accept only the listed names |

`decideWorkerControl` follows this table:

| From | pause | resume | drain | revoke |
|------|-------|--------|-------|--------|
| running | paused | refused `already-running` | draining | revoked |
| paused | refused `already-paused` | running | draining | revoked |
| draining | refused `draining` | running | refused `already-draining` | revoked |
| revoked | refused `revoked` | refused `revoked` | refused `revoked` | refused `revoked` |

## Operator directory

`parseOperatorDirectory(text)` returns `ok` with the ids in file order, or `invalid` with a list of problems. The text has the form `{ "version": 1, "operators": ["operator-1"] }`.

1. Text that is not a JSON object gives one `bad-json` problem and nothing else.
2. A `version` other than the number 1 gives `bad-version`.
3. A missing, empty, or non-array `operators` gives `no-operators`.
4. More than `MAX_OPERATORS` entries, 1000, gives `too-many`.
5. An entry that does not match `OPERATOR_ID_PATTERN` gives `bad-id` with its index.
6. A later use of an id gives `repeated-id` with its index.

## Spend limit

| Export | Contract |
|--------|----------|
| `SPEND_LIMIT_RANGES` | `limitUsd` above 0 and at most 100000. `windowHours` from 1 to 744 |
| `checkSpendLimit(limit)` | Returns one line for each bad field, or none. `windowHours` must be a whole number |
| `decideSpend(spentUsd, limit)` | Returns `over-limit` at or above `limitUsd`, or for a spend that is not finite. Otherwise `allowed` |
