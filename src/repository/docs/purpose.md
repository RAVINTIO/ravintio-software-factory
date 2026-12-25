# Repository - purpose

The repository component implements two ports from `@ravintio/application` for the fixer (ADR-0021).

- `GitFixWorkspaceFactory` clones the target repository into a temporary folder. The workspace reads and writes files inside the clone, runs the check command in a sandbox with no network, and pushes one branch.
- `GitHubPullRequestHost` finds and opens pull requests through the GitHub REST API.
- It holds no change policy, proof decision, or pull request text. The domain and `fixFinding` own those rules.
