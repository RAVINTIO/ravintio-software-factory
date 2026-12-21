import type { CoverageSelection, CoverageSelectionStore } from "@ravintio/application";

const copy = <T>(value: T): T => structuredClone(value);

// One row per entry, viewport and browser combination.
const combinationKey = (selection: CoverageSelection): string =>
  `${selection.entryId}|${selection.viewport}|${selection.browser}`;

// Strictly newer wins, so a tie keeps the record that was stored first.
const isSelectedLater = (candidate: CoverageSelection, current: CoverageSelection): boolean =>
  Date.parse(candidate.selectedAt) > Date.parse(current.selectedAt);

export class InMemoryCoverageSelectionStore implements CoverageSelectionStore {
  private readonly records: CoverageSelection[] = [];

  async latest(): Promise<readonly CoverageSelection[]> {
    const newest = new Map<string, CoverageSelection>();
    for (const selection of this.records) {
      const key = combinationKey(selection);
      const current = newest.get(key);
      if (current === undefined || isSelectedLater(selection, current)) {
        newest.set(key, selection);
      }
    }
    return [...newest.values()].map(copy);
  }

  async record(selection: CoverageSelection): Promise<void> {
    this.records.push(copy(selection));
  }
}
