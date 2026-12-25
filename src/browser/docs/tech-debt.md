# Browser - tech debt

- ESLint is not in the check command. typescript-eslint does not yet declare TypeScript 7 support. Roadmap row 12 adds it.
- The runner holds every event until the run ends. `boundEvidence` cuts the lists afterwards.
