import type { Observation, ObservationStore } from "@ravintio/application";

const copy = <T>(value: T): T => structuredClone(value);

// Newest startedAt first, ties by id descending.
const compareNewestFirst = (a: Observation, b: Observation): number =>
  Date.parse(b.startedAt) - Date.parse(a.startedAt) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

export class InMemoryObservationStore implements ObservationStore {
  private readonly records = new Map<string, Observation>();

  async record(observation: Observation): Promise<void> {
    if (this.records.has(observation.id)) {
      throw new Error(`duplicate observation id: ${observation.id}`);
    }
    this.records.set(observation.id, copy(observation));
  }

  async get(id: string): Promise<Observation | undefined> {
    const observation = this.records.get(id);
    return observation === undefined ? undefined : copy(observation);
  }

  async recent(limit: number): Promise<readonly Observation[]> {
    const sorted = [...this.records.values()].sort(compareNewestFirst);
    return sorted.slice(0, Math.max(0, limit)).map(copy);
  }
}
