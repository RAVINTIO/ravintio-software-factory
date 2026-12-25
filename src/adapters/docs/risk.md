# Adapters - risk

| Risk | Mitigation |
|------|-----------|
| A race writes two versions of one finding | The update guards on the expected version. A test runs 10 commits at once and sees one winner |
| SQL injection through finding or lease fields | Every query passes values as parameters. No code joins input into SQL text |
| A crafted digest reads a file outside the evidence folder | `get` accepts only 64 lowercase hex characters before it joins a path |
| Two workers migrate at once | `migrate` takes a transaction advisory lock first |
| Two registers of one key count sightings out of order | `register` takes a transaction advisory lock on the key. A test runs 10 registers at once and sees one primary |
| Pruning deletes a checkpoint that a replay names | One statement computes the kept chain and deletes the rest. The worker store contract checks chains |
| A bad operator directory starts a worker with a partial list | `loadOperatorDirectory` rejects a file with any problem |
