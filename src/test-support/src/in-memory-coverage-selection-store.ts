import type { CoverageSelection, CoverageSelectionStore } from "@ravintio/application";

const copy = <T>(value: T): T => structuredClone(value);

export class InMemoryCoverageSelectionStore implements CoverageSelectionStore {
  private readonly records: CoverageSelection[] = [];

  async latest(): Promise<readonly CoverageSelection[]> {
    const newest = new Map<string, CoverageSelection>();
    for (const selection of this.records) {
      const key = `${selection.entryId}|${selection.viewport}|${selection.browser}`;
      const current = newest.get(key);
      if (current === undefined || Date.parse(selection.selectedAt) > Date.parse(current.selectedAt)) {
        newest.set(key, selection);
      }
    }
    return [...newest.values()].map(copy);
  }

  async record(selection: CoverageSelection): Promise<void> {
    this.records.push(copy(selection));
  }
}
