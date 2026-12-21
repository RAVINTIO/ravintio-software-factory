# Adapters - risk

| Risk | Mitigation |
|------|-----------|
| A race writes two versions of one finding | The update guards on the expected version. A test runs 10 commits at once and sees one winner |
| SQL injection through finding or lease fields | Every query passes values as parameters. No code joins input into SQL text |
| Two workers migrate at once | `migrate` takes a transaction advisory lock first |
