import type pg from "pg";
import type { CoverageSelection, CoverageSelectionStore } from "@ravintio/application";
import type { Browser, SelectionRationale, Viewport } from "@ravintio/domain";

type CoverageSelectionRow = {
  id: string;
  entry_id: string;
  viewport: Viewport;
  browser: Browser;
  catalogue_version: number;
  rationale: SelectionRationale;
  correlation_id: string;
  selected_at: Date;
};

const toCoverageSelection = (row: CoverageSelectionRow): CoverageSelection => ({
  id: row.id,
  entryId: row.entry_id,
  viewport: row.viewport,
  browser: row.browser,
  catalogueVersion: row.catalogue_version,
  rationale: row.rationale,
  correlationId: row.correlation_id,
  selectedAt: row.selected_at.toISOString(),
});

export class PostgresCoverageSelectionStore implements CoverageSelectionStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async latest(): Promise<readonly CoverageSelection[]> {
    const result = await this.pool.query<CoverageSelectionRow>(
      `SELECT DISTINCT ON (entry_id, viewport, browser)
              id, entry_id, viewport, browser, catalogue_version, rationale, correlation_id, selected_at
         FROM coverage_selections
        ORDER BY entry_id, viewport, browser, selected_at DESC`,
    );
    return result.rows.map(toCoverageSelection);
  }

  async record(selection: CoverageSelection): Promise<void> {
    await this.pool.query(
      `INSERT INTO coverage_selections
         (id, entry_id, viewport, browser, catalogue_version, score, rationale, correlation_id, selected_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        selection.id,
        selection.entryId,
        selection.viewport,
        selection.browser,
        selection.catalogueVersion,
        selection.rationale.score,
        JSON.stringify(selection.rationale),
        selection.correlationId,
        selection.selectedAt,
      ],
    );
  }
}
