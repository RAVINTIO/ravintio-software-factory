import type pg from "pg";
import type { ModelCall, ModelCallStore } from "@ravintio/application";

type ModelCallRow = {
  id: string;
  prompt_id: string;
  prompt_version: string;
  provider: string;
  model_id: string;
  actor_id: string;
  role: ModelCall["role"];
  correlation_id: string;
  started_at: Date;
  latency_ms: number;
  input_digest: string;
  redactions: number;
  input_tokens: number;
  output_tokens: number;
  estimated_cost_usd: string;
  outcome: ModelCall["outcome"];
  reason: string | null;
  failure_category: ModelCall["failureCategory"];
  output: ModelCall["output"];
};

const toModelCall = (row: ModelCallRow): ModelCall => ({
  id: row.id,
  promptId: row.prompt_id,
  promptVersion: row.prompt_version,
  provider: row.provider,
  modelId: row.model_id,
  actorId: row.actor_id,
  role: row.role,
  correlationId: row.correlation_id,
  startedAt: row.started_at.toISOString(),
  latencyMs: row.latency_ms,
  inputDigest: row.input_digest,
  redactions: row.redactions,
  inputTokens: row.input_tokens,
  outputTokens: row.output_tokens,
  estimatedCostUsd: Number(row.estimated_cost_usd),
  outcome: row.outcome,
  reason: row.reason,
  failureCategory: row.failure_category,
  output: row.output,
});

const SELECT_COLUMNS = `id, prompt_id, prompt_version, provider, model_id, actor_id, role, correlation_id,
       started_at, latency_ms, input_digest, redactions, input_tokens, output_tokens,
       estimated_cost_usd::text AS estimated_cost_usd, outcome, reason, failure_category, output`;

export class PostgresModelCallStore implements ModelCallStore {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  async record(call: ModelCall): Promise<void> {
    await this.pool.query(
      `INSERT INTO model_calls
         (id, prompt_id, prompt_version, provider, model_id, actor_id, role, correlation_id,
          started_at, latency_ms, input_digest, redactions, input_tokens, output_tokens,
          estimated_cost_usd, outcome, reason, failure_category, output)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
      [
        call.id,
        call.promptId,
        call.promptVersion,
        call.provider,
        call.modelId,
        call.actorId,
        call.role,
        call.correlationId,
        call.startedAt,
        call.latencyMs,
        call.inputDigest,
        call.redactions,
        call.inputTokens,
        call.outputTokens,
        call.estimatedCostUsd,
        call.outcome,
        call.reason,
        call.failureCategory,
        call.output === null ? null : JSON.stringify(call.output),
      ],
    );
  }

  async get(id: string): Promise<ModelCall | undefined> {
    const result = await this.pool.query<ModelCallRow>(`SELECT ${SELECT_COLUMNS} FROM model_calls WHERE id = $1`, [id]);
    const row = result.rows[0];
    return row === undefined ? undefined : toModelCall(row);
  }

  async forCorrelation(correlationId: string): Promise<readonly ModelCall[]> {
    const result = await this.pool.query<ModelCallRow>(
      `SELECT ${SELECT_COLUMNS} FROM model_calls WHERE correlation_id = $1 ORDER BY started_at ASC, id ASC`,
      [correlationId],
    );
    return result.rows.map(toModelCall);
  }

  async spentSince(since: string): Promise<number> {
    const result = await this.pool.query<{ spent: string }>(
      "SELECT round(coalesce(sum(estimated_cost_usd), 0), 6)::text AS spent FROM model_calls WHERE started_at >= $1",
      [since],
    );
    return Number(result.rows[0]?.spent);
  }
}
