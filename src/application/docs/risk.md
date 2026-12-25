# Application - risk

| Risk | Mitigation |
|------|-----------|
| A later store adapter breaks the all-or-nothing commit | Row 2 adds a store contract test that every adapter must pass |
| A repeated role denial floods the sink | Each attempt is a real denial. Row 10 adds rate limits |
