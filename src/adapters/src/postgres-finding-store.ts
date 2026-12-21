import type pg from "pg";
import type { CommitInput, CommitResult, FindingStore, Outcome } from "@ravintio/application";
import type { Finding, FindingState, ModelMetadata, Role, TransitionEvent } from "@ravintio/domain";

type FindingRow = {
  id: string;
  state: FindingState;
  version: number;
  created_at: Date;
};

type EventRow = {
  finding_id: string;
  sequence: number;
  actor_id: string;
  role: Role;
  occurred_at: Date;
  correlation_id: string;
  from_state: FindingState | null;
  to_state: FindingState;
  reason: string;
  policy_decision: string;
  evidence_refs: string[];
  model: ModelMetadata | null;
};

const toEvent = (row: EventRow): TransitionEvent => ({
  findingId: row.finding_id,
  sequence: row.sequence,
  actorId: row.actor_id,
  role: row.role,
  occurredAt: row.occurred_at.toISOString(),
  correlationId: row.correlation_id,
  fromState: row.from_state,
  toState: row.to_state,
  reason: row.reason,
  policyDecision: row.policy_decision,
  evidenceRefs: row.evidence_refs,
  ...(row.model === null ? {} : { model: row.model }),
});

export class PostgresFindingStore implements FindingStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async commit(input: CommitInput): Promise<CommitResult> {
    const { finding, event, expectedVersion, idempotencyKey, outcome } = input;
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const guarded =
        expectedVersion === 0
          ? await client.query(
              "INSERT INTO findings (id, state, version, created_at) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING",
              [finding.id, finding.state, finding.version, finding.createdAt],
            )
          : await client.query(
              "UPDATE findings SET state = $2, version = $3 WHERE id = $1 AND version = $4",
              [finding.id, finding.state, finding.version, expectedVersion],
            );

      if (guarded.rowCount !== 1) {
        await client.query("ROLLBACK");
        const actual = await client.query<{ version: number }>(
          "SELECT version FROM findings WHERE id = $1",
          [finding.id],
        );
        return { kind: "version-conflict", actualVersion: actual.rows[0]?.version ?? 0 };
      }

      await client.query(
        `INSERT INTO transition_events
           (finding_id, sequence, actor_id, role, occurred_at, correlation_id, from_state, to_state,
            reason, policy_decision, evidence_refs, model)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          event.findingId,
          event.sequence,
          event.actorId,
          event.role,
          event.occurredAt,
          event.correlationId,
          event.fromState,
          event.toState,
          event.reason,
          event.policyDecision,
          JSON.stringify(event.evidenceRefs),
          event.model === undefined ? null : JSON.stringify(event.model),
        ],
      );

      await client.query(
        "INSERT INTO idempotency_records (key, outcome, recorded_at) VALUES ($1, $2, now())",
        [idempotencyKey, JSON.stringify(outcome)],
      );

      await client.query("COMMIT");
      return { kind: "ok" };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async get(findingId: string): Promise<Finding | undefined> {
    const result = await this.pool.query<FindingRow>(
      "SELECT id, state, version, created_at FROM findings WHERE id = $1",
      [findingId],
    );
    const row = result.rows[0];
    if (row === undefined) {
      return undefined;
    }
    return {
      id: row.id,
      state: row.state,
      version: row.version,
      createdAt: row.created_at.toISOString(),
    };
  }

  async events(findingId: string): Promise<readonly TransitionEvent[]> {
    const result = await this.pool.query<EventRow>(
      `SELECT finding_id, sequence, actor_id, role, occurred_at, correlation_id, from_state, to_state,
              reason, policy_decision, evidence_refs, model
         FROM transition_events
        WHERE finding_id = $1
        ORDER BY sequence`,
      [findingId],
    );
    return result.rows.map(toEvent);
  }

  async outcomeFor(idempotencyKey: string): Promise<Outcome | undefined> {
    const result = await this.pool.query<{ outcome: Outcome }>(
      "SELECT outcome FROM idempotency_records WHERE key = $1",
      [idempotencyKey],
    );
    return result.rows[0]?.outcome;
  }
}
