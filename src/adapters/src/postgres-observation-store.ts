import type pg from "pg";
import type { Observation, ObservationStore } from "@ravintio/application";

type ObservationRow = {
  id: string;
  selection_id: string;
  entry_id: string;
  viewport: Observation["viewport"];
  browser: Observation["browser"];
  catalogue_version: number;
  start_url: string;
  outcome: Observation["outcome"];
  started_at: Date;
  finished_at: Date;
  environment: Observation["environment"];
  evidence: Observation["evidence"];
  artefacts: Observation["artefacts"];
  redactions: number;
  dropped: Observation["dropped"];
  correlation_id: string;
};

const toObservation = (row: ObservationRow): Observation => ({
  id: row.id,
  selectionId: row.selection_id,
  entryId: row.entry_id,
  viewport: row.viewport,
  browser: row.browser,
  catalogueVersion: row.catalogue_version,
  startUrl: row.start_url,
  outcome: row.outcome,
  startedAt: row.started_at.toISOString(),
  finishedAt: row.finished_at.toISOString(),
  environment: row.environment,
  evidence: row.evidence,
  artefacts: row.artefacts,
  redactions: row.redactions,
  dropped: row.dropped,
  correlationId: row.correlation_id,
});

const SELECT_COLUMNS = `id, selection_id, entry_id, viewport, browser, catalogue_version, start_url, outcome,
       started_at, finished_at, environment, evidence, artefacts, redactions, dropped, correlation_id`;

export class PostgresObservationStore implements ObservationStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async record(observation: Observation): Promise<void> {
    await this.pool.query(
      `INSERT INTO observations
         (id, selection_id, entry_id, viewport, browser, catalogue_version, start_url, outcome,
          started_at, finished_at, environment, evidence, artefacts, redactions, dropped, correlation_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
      [
        observation.id,
        observation.selectionId,
        observation.entryId,
        observation.viewport,
        observation.browser,
        observation.catalogueVersion,
        observation.startUrl,
        observation.outcome,
        observation.startedAt,
        observation.finishedAt,
        JSON.stringify(observation.environment),
        JSON.stringify(observation.evidence),
        JSON.stringify(observation.artefacts),
        observation.redactions,
        JSON.stringify(observation.dropped),
        observation.correlationId,
      ],
    );
  }

  async get(id: string): Promise<Observation | undefined> {
    const result = await this.pool.query<ObservationRow>(
      `SELECT ${SELECT_COLUMNS} FROM observations WHERE id = $1`,
      [id],
    );
    const row = result.rows[0];
    return row === undefined ? undefined : toObservation(row);
  }

  async recent(limit: number): Promise<readonly Observation[]> {
    const result = await this.pool.query<ObservationRow>(
      `SELECT ${SELECT_COLUMNS} FROM observations ORDER BY started_at DESC, id DESC LIMIT $1`,
      [limit],
    );
    return result.rows.map(toObservation);
  }
}
