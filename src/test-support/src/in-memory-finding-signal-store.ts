import type { FindingSignal, FindingSignalStore } from "@ravintio/application";

const copy = <T>(value: T): T => structuredClone(value);

export class InMemoryFindingSignalStore implements FindingSignalStore {
  private readonly records = new Map<string, FindingSignal>();

  async record(signal: FindingSignal): Promise<void> {
    if (this.records.has(signal.findingId)) {
      throw new Error(`duplicate signal for finding: ${signal.findingId}`);
    }
    this.records.set(signal.findingId, copy(signal));
  }

  async get(findingId: string): Promise<FindingSignal | undefined> {
    const signal = this.records.get(findingId);
    return signal === undefined ? undefined : copy(signal);
  }
}
