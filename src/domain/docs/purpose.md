# Domain - purpose

The domain component decides whether a finding may move to a requested state. It also builds the frozen event that records the move. It holds no state and performs no I/O.

- States: Candidate, Triaging, Duplicate, Rejected, Ready, InProgress, PrOpen, HumanDecision, Resolved, Blocked.
- Roles: discovery, triage, fixer, human.
- The `TRANSITIONS` table lists 11 rules. Each rule names one role.
- Duplicate, Rejected, Resolved, and Blocked are terminal.
- `decideLease` grants, renews, or refuses a work lease on a finding.
- `parseCatalogue` checks a coverage catalogue and returns every error with its path.
- `selectCoverage` scores each live catalogue combination and picks the next one to test.
- `redactText`, `redactUrl`, and `redactHeaders` remove secrets and emails from evidence.
- `hasCredential` tells whether a text holds a credential. It does not count emails.
- `boundEvidence` cuts evidence to its size limits.
- `extractSignals`, `normaliseSignal`, and `dedupBasis` turn evidence into signals and the basis of a dedup key.
- `decideTriage` classifies a signal and promotes, defers, or rejects it by `triage-policy/v1`.
- `checkOutput` and `checkOutputPolicy` check model output against a prompt's output schema, refusal field, and confidence cap.
- `guardModelRequest` checks the caller's role, redacts the untrusted text, and refuses text over the prompt limit. `estimateCost` prices a call.
- `checkPromptDefinition` checks a prompt definition before use.
- `checkChangeSet` checks a proposed fix by a fixed change policy. `decideRegressionProof` decides whether the check results prove the fix.
- `fixBranchName` and `renderPullRequest` give the branch name and the pull request text.
- `decideWorkerControl` and `mayStartStep` decide what a control command does and whether a worker may start a step.
- `parseOperatorDirectory` checks the text of an operator directory and lists every problem.
- `checkSpendLimit` checks a spend limit. `decideSpend` decides whether the spend has reached it.

It does not store findings, read clocks, generate ids, read files, or report security events. The application component does those.
