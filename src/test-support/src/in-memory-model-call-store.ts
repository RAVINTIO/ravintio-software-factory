import type { ModelCall, ModelCallStore } from "@ravintio/application";

const copy = <T>(value: T): T => structuredClone(value);

export class InMemoryModelCallStore implements ModelCallStore {
  private readonly records = new Map<string, ModelCall>();

  async record(call: ModelCall): Promise<void> {
    if (this.records.has(call.id)) throw new Error(`duplicate model call id: ${call.id}`);
    this.records.set(call.id, copy(call));
  }

  async get(id: string): Promise<ModelCall | undefined> {
    const call = this.records.get(id);
    return call === undefined ? undefined : copy(call);
  }

  async forCorrelation(correlationId: string): Promise<readonly ModelCall[]> {
    return [...this.records.values()]
      .filter((call) => call.correlationId === correlationId)
      .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map(copy);
  }

  async spentSince(since: string): Promise<number> {
    const sinceMs = Date.parse(since);
    const sum = [...this.records.values()]
      .filter((call) => Date.parse(call.startedAt) >= sinceMs)
      .reduce((total, call) => total + call.estimatedCostUsd, 0);
    return Math.round(sum * 1_000_000) / 1_000_000;
  }
}
