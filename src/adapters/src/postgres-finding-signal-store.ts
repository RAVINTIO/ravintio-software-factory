import type pg from "pg";
import type { FindingSignal, FindingSignalStore } from "@ravintio/application";

type FindingSignalRow = {
  finding_id: string;
  observation_id: string;
  entry_id: string;
  viewport: FindingSignal["viewport"];
  browser: FindingSignal["browser"];
  category: FindingSignal["category"];
  message: string;
  url: string;
  recorded_at: Date;
};

const toFindingSignal = (row: FindingSignalRow): FindingSignal => ({
  findingId: row.finding_id,
  observationId: row.observation_id,
  entryId: row.entry_id,
  viewport: row.viewport,
  browser: row.browser,
  category: row.category,
  message: row.message,
  url: row.url,
  recordedAt: row.recorded_at.toISOString(),
});

export class PostgresFindingSignalStore implements FindingSignalStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async record(signal: FindingSignal): Promise<void> {
    await this.pool.query(
      `INSERT INTO finding_signals
         (finding_id, observation_id, entry_id, viewport, browser, category, message, url, recorded_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        signal.findingId,
        signal.observationId,
        signal.entryId,
        signal.viewport,
        signal.browser,
        signal.category,
        signal.message,
        signal.url,
        signal.recordedAt,
      ],
    );
  }

  async get(findingId: string): Promise<FindingSignal | undefined> {
    const result = await this.pool.query<FindingSignalRow>(
      `SELECT finding_id, observation_id, entry_id, viewport, browser, category, message, url, recorded_at
         FROM finding_signals WHERE finding_id = $1`,
      [findingId],
    );
    const row = result.rows[0];
    return row === undefined ? undefined : toFindingSignal(row);
  }
}
