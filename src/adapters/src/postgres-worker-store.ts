import type pg from "pg";
import type {
  ApplyControlResult,
  Checkpoint,
  CheckpointResult,
  WorkerControl,
  WorkerControlEvent,
  WorkerStore,
} from "@ravintio/application";
import { withTransaction } from "./transaction.ts";

type ControlRow = {
  worker_id: string;
  state: WorkerControl["state"];
  version: number;
  updated_at: Date;
};

type EventRow = {
  id: string;
  worker_id: string;
  command: WorkerControlEvent["command"];
  from_state: WorkerControlEvent["from"];
  to_state: WorkerControlEvent["to"];
  actor_id: string;
  role: WorkerControlEvent["role"];
  reason: string;
  correlation_id: string;
  occurred_at: Date;
};

type CheckpointRow = {
  id: string;
  worker_id: string;
  step: Checkpoint["step"];
  replay_of: string | null;
  correlation_id: string;
  started_at: Date;
  finished_at: Date | null;
  status: Checkpoint["status"];
  outcome_kind: string | null;
  error_type: string | null;
};

const toEvent = (row: EventRow): WorkerControlEvent => ({
  id: row.id,
  workerId: row.worker_id,
  command: row.command,
  from: row.from_state,
  to: row.to_state,
  actorId: row.actor_id,
  role: row.role,
  reason: row.reason,
  correlationId: row.correlation_id,
  occurredAt: row.occurred_at.toISOString(),
});

const toCheckpoint = (row: CheckpointRow): Checkpoint => ({
  id: row.id,
  workerId: row.worker_id,
  step: row.step,
  replayOf: row.replay_of,
  correlationId: row.correlation_id,
  startedAt: row.started_at.toISOString(),
  finishedAt: row.finished_at === null ? null : row.finished_at.toISOString(),
  status: row.status,
  outcomeKind: row.outcome_kind,
  errorType: row.error_type,
});

const CHECKPOINT_COLUMNS = `id, worker_id, step, replay_of, correlation_id, started_at, finished_at, status,
       outcome_kind, error_type`;

export class PostgresWorkerStore implements WorkerStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async getControl(workerId: string): Promise<WorkerControl | undefined> {
    const result = await this.pool.query<ControlRow>(
      "SELECT worker_id, state, version, updated_at FROM worker_controls WHERE worker_id = $1",
      [workerId],
    );
    const row = result.rows[0];
    if (row === undefined) {
      return undefined;
    }
    return {
      workerId: row.worker_id,
      state: row.state,
      version: row.version,
      updatedAt: row.updated_at.toISOString(),
    };
  }

  async applyControl(event: WorkerControlEvent, expectedVersion: number): Promise<ApplyControlResult> {
    return withTransaction<ApplyControlResult>(this.pool, async (client) => {
      const guarded =
        expectedVersion === 0
          ? await client.query(
              `INSERT INTO worker_controls (worker_id, state, version, updated_at)
               VALUES ($1, $2, 1, $3) ON CONFLICT (worker_id) DO NOTHING`,
              [event.workerId, event.to, event.occurredAt],
            )
          : await client.query(
              `UPDATE worker_controls SET state = $2, version = version + 1, updated_at = $3
                WHERE worker_id = $1 AND version = $4`,
              [event.workerId, event.to, event.occurredAt, expectedVersion],
            );

      if (guarded.rowCount !== 1) {
        return { commit: false, value: { kind: "conflict" } };
      }

      await client.query(
        `INSERT INTO worker_control_events
           (id, worker_id, command, from_state, to_state, actor_id, role, reason, correlation_id, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          event.id,
          event.workerId,
          event.command,
          event.from,
          event.to,
          event.actorId,
          event.role,
          event.reason,
          event.correlationId,
          event.occurredAt,
        ],
      );

      return { commit: true, value: { kind: "ok" } };
    });
  }

  async controlEvents(workerId: string): Promise<readonly WorkerControlEvent[]> {
    const result = await this.pool.query<EventRow>(
      `SELECT id, worker_id, command, from_state, to_state, actor_id, role, reason, correlation_id, occurred_at
         FROM worker_control_events
        WHERE worker_id = $1
        ORDER BY seq`,
      [workerId],
    );
    return result.rows.map(toEvent);
  }

  async startCheckpoint(checkpoint: Checkpoint): Promise<void> {
    await this.pool.query(
      `INSERT INTO worker_checkpoints
         (id, worker_id, step_kind, step, replay_of, correlation_id, started_at, finished_at, status,
          outcome_kind, error_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        checkpoint.id,
        checkpoint.workerId,
        checkpoint.step.kind,
        JSON.stringify(checkpoint.step),
        checkpoint.replayOf,
        checkpoint.correlationId,
        checkpoint.startedAt,
        checkpoint.finishedAt,
        checkpoint.status,
        checkpoint.outcomeKind,
        checkpoint.errorType,
      ],
    );
  }

  async finishCheckpoint(id: string, result: CheckpointResult): Promise<void> {
    await this.pool.query(
      `UPDATE worker_checkpoints SET status = $2, finished_at = $3, outcome_kind = $4, error_type = $5
        WHERE id = $1`,
      [id, result.status, result.finishedAt, result.outcomeKind, result.errorType],
    );
  }

  async getCheckpoint(id: string): Promise<Checkpoint | undefined> {
    const result = await this.pool.query<CheckpointRow>(
      `SELECT ${CHECKPOINT_COLUMNS} FROM worker_checkpoints WHERE id = $1`,
      [id],
    );
    const row = result.rows[0];
    return row === undefined ? undefined : toCheckpoint(row);
  }

  async checkpoints(workerId: string, limit: number): Promise<readonly Checkpoint[]> {
    const result = await this.pool.query<CheckpointRow>(
      `SELECT ${CHECKPOINT_COLUMNS} FROM worker_checkpoints WHERE worker_id = $1 ORDER BY seq DESC LIMIT $2`,
      [workerId, limit],
    );
    return result.rows.map(toCheckpoint);
  }

  async pruneCheckpoints(before: string): Promise<number> {
    // One statement, so PostgreSQL checks the replay_of foreign key after the whole chain goes.
    const result = await this.pool.query(
      `WITH RECURSIVE kept AS (
         SELECT id, replay_of FROM worker_checkpoints WHERE status = 'started' OR finished_at >= $1
         UNION
         SELECT c.id, c.replay_of FROM worker_checkpoints c JOIN kept k ON c.id = k.replay_of
       )
       DELETE FROM worker_checkpoints WHERE id NOT IN (SELECT id FROM kept)`,
      [before],
    );
    return result.rowCount ?? 0;
  }
}
