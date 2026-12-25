# application - tech debt

- ESLint is not in the check command. typescript-eslint does not yet declare TypeScript 7 support. Roadmap row 10 adds it.
- Two triage workers that claim one Candidate at the same moment can each record a decision. A work lease per finding (ADR-0008) guards this once the scheduled loop of roadmap row 8 runs triage.
