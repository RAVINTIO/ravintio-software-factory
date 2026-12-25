# Repository - scope

- In: `GitFixWorkspaceFactory` behind the `FixWorkspaceFactory` port, and `GitHubPullRequestHost` behind the `PullRequestHost` port.
- Out: merge, review, labels, and other code hosts.
- In: the check sandbox, its limits, the probe, and the `runAs` user.
- Out: a container runtime, network access for package installs, a cgroup memory limit, and a read-only host view.
- Deferred: the probe at worker start, roadmap row 14.
