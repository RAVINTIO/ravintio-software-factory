# Quality gates - scope

- In: the secret scan and lint tests, checks that `pnpm check` and CI run the scan, and the CI pin and weekly mutation checks.
- Out: a pre-commit hook. The pack owns the git hooks.
- Deferred: nothing.
