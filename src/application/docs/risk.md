# Application - risk

| Risk | Mitigation |
|------|-----------|
| A later store adapter breaks the all-or-nothing commit | Row 2 adds a store contract test that every adapter must pass |
| A repeated role denial floods the sink | Each attempt is a real denial. Row 10 adds rate limits |
| Pruning breaks a replay link | The store keeps each checkpoint that a kept checkpoint names |
| The credential check refuses a valid route, such as one with `promo_code` | The check matches the redaction rules, which strip that value from evidence |
