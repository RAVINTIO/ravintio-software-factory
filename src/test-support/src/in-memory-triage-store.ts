import type { TriageDecision, TriageRegistration, TriageStore } from "@ravintio/application";

type Key = { readonly primaryFindingId: string; readonly observations: Set<string> };

export class InMemoryTriageStore implements TriageStore {
  private readonly keys = new Map<string, Key>();
  private readonly log: TriageDecision[] = [];

  async register(dedupKey: string, findingId: string, observationId: string, _at: string): Promise<TriageRegistration> {
    let key = this.keys.get(dedupKey);
    if (key === undefined) {
      key = { primaryFindingId: findingId, observations: new Set() };
      this.keys.set(dedupKey, key);
    }
    key.observations.add(observationId);
    return { primaryFindingId: key.primaryFindingId, sightings: key.observations.size };
  }

  async record(decision: TriageDecision): Promise<void> {
    this.log.push(structuredClone(decision));
  }

  async decisions(findingId: string): Promise<readonly TriageDecision[]> {
    return this.log.filter((d) => d.findingId === findingId).map((d) => structuredClone(d));
  }
}
