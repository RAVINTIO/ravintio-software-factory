# Domain - risk

| Risk | Mitigation |
|------|-----------|
| A wrong row in `TRANSITIONS` lets a role skip a stage | Tests cover every state, target, and role pair. The mutation score is 100 against a break threshold of 90 |
| A caller edits the table at run time | The table and each rule are frozen |
| `hasCredential` misses a credential format that no pattern matches | It shares its patterns and secret query names with redaction. Tests cover each kind |
| A bad directory file grants a partial list of operators | `parseOperatorDirectory` returns no ids when it finds any problem |
