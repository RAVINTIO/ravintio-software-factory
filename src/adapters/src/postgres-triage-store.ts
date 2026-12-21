import type pg from "pg";
import type { TriageDecision, TriageRegistration, TriageStore } from "@ravintio/application";
import { withTransaction } from "./transaction.ts";

type DecisionRow = {
  id: string;
  finding_id: string;
  primary_finding_id: string | null;
  observation_id: string;
  dedup_key: string;
  decision: TriageDecision["decision"];
  reason: string;
  policy_version: string;
  severity: TriageDecision["severity"];
  confidence: TriageDecision["confidence"];
  reproducibility: TriageDecision["reproducibility"];
  customer_impact: TriageDecision["customerImpact"];
  owner: string | null;
  sightings: number;
  actor_id: string;
  correlation_id: string;
  decided_at: Date;
};

const toDecision = (row: DecisionRow): TriageDecision => ({
  id: row.id,
  findingId: row.finding_id,
  primaryFindingId: row.primary_finding_id,
  observationId: row.observation_id,
  dedupKey: row.dedup_key,
  decision: row.decision,
  reason: row.reason,
  policyVersion: row.policy_version,
  severity: row.severity,
  confidence: row.confidence,
  reproducibility: row.reproducibility,
  customerImpact: row.customer_impact,
  owner: row.owner,
  sightings: row.sightings,
  actorId: row.actor_id,
  correlationId: row.correlation_id,
  decidedAt: row.decided_at.toISOString(),
});

export class PostgresTriageStore implements TriageStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async register(dedupKey: string, findingId: string, observationId: string, at: string): Promise<TriageRegistration> {
    return withTransaction(this.pool, async (client) => {
      // Serialise registers of one key so each sees the others' sightings.
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [dedupKey]);
      await client.query(
        `INSERT INTO dedup_keys (dedup_key, primary_finding_id, first_seen_at)
         VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [dedupKey, findingId, at],
      );
      await client.query(
        `INSERT INTO dedup_sightings (dedup_key, observation_id, seen_at)
         VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [dedupKey, observationId, at],
      );
      const result = await client.query<{ primary_finding_id: string; sightings: string }>(
        `SELECT k.primary_finding_id,
                (SELECT count(*) FROM dedup_sightings s WHERE s.dedup_key = k.dedup_key) AS sightings
           FROM dedup_keys k WHERE k.dedup_key = $1`,
        [dedupKey],
      );
      const row = result.rows[0];
      if (row === undefined) throw new Error(`dedup key vanished: ${dedupKey}`);
      return { commit: true, value: { primaryFindingId: row.primary_finding_id, sightings: Number(row.sightings) } };
    });
  }

  async record(d: TriageDecision): Promise<void> {
    await this.pool.query(
      `INSERT INTO triage_decisions
         (id, finding_id, primary_finding_id, observation_id, dedup_key, decision, reason, policy_version,
          severity, confidence, reproducibility, customer_impact, owner, sightings, actor_id, correlation_id, decided_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        d.id, d.findingId, d.primaryFindingId, d.observationId, d.dedupKey, d.decision, d.reason, d.policyVersion,
        d.severity, d.confidence, d.reproducibility, d.customerImpact, d.owner, d.sightings, d.actorId,
        d.correlationId, d.decidedAt,
      ],
    );
  }

  async decisions(findingId: string): Promise<readonly TriageDecision[]> {
    const result = await this.pool.query<DecisionRow>(
      `SELECT id, finding_id, primary_finding_id, observation_id, dedup_key, decision, reason, policy_version,
              severity, confidence, reproducibility, customer_impact, owner, sightings, actor_id, correlation_id, decided_at
         FROM triage_decisions WHERE finding_id = $1 ORDER BY decided_at, seq`,
      [findingId],
    );
    return result.rows.map(toDecision);
  }
}
