import type { CommitInput, CommitResult, FindingStore, Outcome } from "@ravintio/application";
import type { Finding, TransitionEvent } from "@ravintio/domain";

const copy = <T>(value: T): T => structuredClone(value);

export class InMemoryFindingStore implements FindingStore {
  private readonly findings = new Map<string, Finding>();
  private readonly log: TransitionEvent[] = [];
  private readonly outcomes = new Map<string, Outcome>();

  async commit(input: CommitInput): Promise<CommitResult> {
    const actualVersion = this.findings.get(input.finding.id)?.version ?? 0;
    if (actualVersion !== input.expectedVersion) {
      return { kind: "version-conflict", actualVersion };
    }
    this.findings.set(input.finding.id, copy(input.finding));
    this.log.push(copy(input.event));
    this.outcomes.set(input.idempotencyKey, copy(input.outcome));
    return { kind: "ok" };
  }

  async get(findingId: string): Promise<Finding | undefined> {
    const finding = this.findings.get(findingId);
    return finding === undefined ? undefined : copy(finding);
  }

  async events(findingId: string): Promise<readonly TransitionEvent[]> {
    return this.log.filter((event) => event.findingId === findingId).map(copy);
  }

  async outcomeFor(idempotencyKey: string): Promise<Outcome | undefined> {
    const outcome = this.outcomes.get(idempotencyKey);
    return outcome === undefined ? undefined : copy(outcome);
  }

  allEvents(): TransitionEvent[] {
    return this.log.map(copy);
  }
}
