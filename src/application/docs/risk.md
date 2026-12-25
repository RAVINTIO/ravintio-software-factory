# Application - risk

| Risk | Mitigation |
|------|-----------|
| A later store adapter breaks the all-or-nothing commit | Row 2 adds a store contract test that every adapter must pass |
| A flood of denials or blocked requests fills the store | Application stores at most 100 events for each subject in 60 minutes |
| A flood hides a real attack in the suppressed count | The first 100 events stay stored, and the counter shows the size of the flood |
| An operator prunes the trail of a recent incident | The prune keeps 90 days at least and needs a listed operator |
| Pruning breaks a replay link | The store keeps each checkpoint that a kept checkpoint names |
| The credential check refuses a valid route, such as one with `promo_code` | The check matches the redaction rules, which strip that value from evidence |
| A caller claims a listed operator id | The directory authenticates nothing. Row 14 binds the id to the operator's session |
| Calls in flight at the same moment pass the spend limit | Each prompt caps its output tokens, which bounds the cost of each call |
| A spend denial during a fix strands the finding | `fixFinding` returns `spend-limited` and keeps the finding in InProgress for a later run |
| A provider outage blocks findings for good | `fixFinding` returns `model-unavailable` for a transient failure and keeps the finding in InProgress |
