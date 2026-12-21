# Domain - purpose

The domain component decides whether a finding may move to a requested state. It also builds the frozen event that records the move. It holds no state and performs no I/O.

- States: Candidate, Triaging, Duplicate, Rejected, Ready, InProgress, PrOpen, HumanDecision, Resolved, Blocked.
- Roles: discovery, triage, fixer, human.
- The `TRANSITIONS` table lists 11 rules. Each rule names one role.
- Duplicate, Rejected, Resolved, and Blocked are terminal.

It does not store findings, read clocks, generate ids, or report security events. The application component does those.
