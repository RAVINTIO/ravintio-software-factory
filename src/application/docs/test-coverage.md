# Application - test coverage

| Test file | Covers |
|-----------|--------|
| `test/test-req-003-transition-use-case.test.ts` | Stale versions, idempotent replay, role denials, commit races, model metadata, store contract |
| `test/test-req-004-demo-walk.test.ts` | The demo walk in process and as a child process, a broken step, an empty walk, event times |

Mutation score: 94.17 (break threshold 80). The survivors are demo fixture literals and one equivalent mutant in `withModel`.
