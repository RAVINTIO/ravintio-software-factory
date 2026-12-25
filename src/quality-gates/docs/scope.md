# Quality gates - scope

- In: the secret scan test, checks that `pnpm check` and CI run the scan, and checks of the CI pins and the weekly mutation workflow.
- Out: a pre-commit hook. The pack owns the git hooks.
- Deferred: nothing.
