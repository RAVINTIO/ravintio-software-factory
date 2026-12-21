// req-007: PostgreSQL adapters. Database suites run only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CommitInput, FindingStore, Outcome } from "@ravintio/application";
import { POLICY_DECISION, type Finding, type FindingState, type TransitionEvent } from "@ravintio/domain";
import { findingStoreContract, leaseStoreContract } from "@ravintio/test-support";
import { migrate, PostgresFindingStore, PostgresLeaseStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;
const MIGRATIONS_DIR = fileURLToPath(new URL("../migrations/", import.meta.url));
const TABLES = ["findings", "transition_events", "idempotency_records", "work_leases"];
const FINDING_ID = "finding-1";
const T0 = "2026-01-01T00:00:00.000Z";

it("req-007 guard: database required in CI", () => {
  if (process.env.REQUIRE_DATABASE === "1") {
    expect(process.env.DATABASE_URL, "DATABASE_URL must be set when REQUIRE_DATABASE=1").toBeTruthy();
  }
});

// Builds a commit that moves the finding from expectedVersion to expectedVersion + 1.
function commitFor(
  expectedVersion: number,
  fromState: FindingState | null,
  toState: FindingState,
  idempotencyKey: string,
  findingId = FINDING_ID,
): CommitInput {
  const isCandidate = fromState === null;
  const finding: Finding = { id: findingId, state: toState, version: expectedVersion + 1, createdAt: T0 };
  const event: TransitionEvent = {
    findingId,
    sequence: expectedVersion + 1,
    actorId: isCandidate ? "worker-discovery" : "worker-triage",
    role: isCandidate ? "discovery" : "triage",
    occurredAt: T0,
    correlationId: "corr-1",
    fromState,
    toState,
    reason: "step",
    policyDecision: POLICY_DECISION,
    evidenceRefs: ["ev-1"],
  };
  const outcome: Outcome = { kind: "committed", finding, event };
  return { finding, event, expectedVersion, idempotencyKey, outcome };
}

suite("req-007 postgres adapters", () => {
  let admin: pg.Pool;
  let pool: pg.Pool;
  let schema: string;

  const newSchemaName = (): string => `t_${Date.now()}_${randomBytes(4).toString("hex")}`;
  const poolFor = (name: string): pg.Pool =>
    new Pool({
      connectionString: DATABASE_URL,
      max: 20,
      options: `-c search_path=${name}`,
    });

  async function truncateAll(): Promise<void> {
    await pool.query("TRUNCATE findings, transition_events, idempotency_records, work_leases");
  }

  beforeAll(async () => {
    schema = newSchemaName();
    admin = new Pool({ connectionString: DATABASE_URL });
    await admin.query(`CREATE SCHEMA "${schema}"`);
    pool = poolFor(schema);
    await migrate(pool);
  });

  afterAll(async () => {
    await pool?.end();
    await admin?.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin?.end();
  });

  findingStoreContract("PostgresFindingStore", async () => {
    await truncateAll();
    return { store: new PostgresFindingStore(pool) };
  });

  leaseStoreContract("PostgresLeaseStore", async () => {
    await truncateAll();
    return { store: new PostgresLeaseStore(pool) };
  });

  it("req-007 AC-2: one winner under concurrency", async () => {
    await truncateAll();
    const store: FindingStore = new PostgresFindingStore(pool);
    expect(await store.commit(commitFor(0, null, "Candidate", "k-create"))).toEqual({ kind: "ok" });

    const attempts = Array.from({ length: 10 }, (_, i) =>
      store.commit(commitFor(1, "Candidate", "Triaging", `k-race-${i}`)),
    );
    const results = await Promise.all(attempts);

    expect(results.filter((r) => r.kind === "ok")).toHaveLength(1);
    expect(results.filter((r) => r.kind === "version-conflict")).toHaveLength(9);
    expect(await store.events(FINDING_ID)).toHaveLength(2);
  });

  it("req-007 AC-3: migrate twice on an empty schema leaves one row per SQL file and the tables", async () => {
    const name = newSchemaName();
    await admin.query(`CREATE SCHEMA "${name}"`);
    const fresh = poolFor(name);
    try {
      await migrate(fresh);
      await migrate(fresh);

      const expected = readdirSync(MIGRATIONS_DIR).filter((file) => file.endsWith(".sql")).length;
      const rows = await fresh.query<{ n: number }>("SELECT count(*)::int AS n FROM schema_migrations");
      expect(rows.rows[0]?.n).toBe(expected);

      const tables = await fresh.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()",
      );
      expect(tables.rows.map((row) => row.table_name)).toEqual(expect.arrayContaining(TABLES));
    } finally {
      await fresh.end();
      await admin.query(`DROP SCHEMA IF EXISTS "${name}" CASCADE`);
    }
  });

  it("req-007 AC-3: 50 single transitions commit with p95 under 50 ms", async () => {
    await truncateAll();
    const store = new PostgresFindingStore(pool);
    expect(await store.commit(commitFor(0, null, "Candidate", "k-create"))).toEqual({ kind: "ok" });

    const durations: number[] = [];
    let from: FindingState = "Candidate";
    for (let i = 0; i < 50; i++) {
      const to: FindingState = from === "Candidate" ? "Triaging" : "Candidate";
      const commit = commitFor(i + 1, from, to, `k-p95-${i}`);
      const start = performance.now();
      const result = await store.commit(commit);
      durations.push(performance.now() - start);
      expect(result).toEqual({ kind: "ok" });
      from = to;
    }

    durations.sort((a, b) => a - b);
    const p95 = durations[Math.ceil(0.95 * durations.length) - 1] ?? Number.POSITIVE_INFINITY;
    expect(p95).toBeLessThan(50);
  });

  it("req-007 a commit whose idempotency key already exists rolls back the finding update", async () => {
    await truncateAll();
    const store = new PostgresFindingStore(pool);
    expect(await store.commit(commitFor(0, null, "Candidate", "k-create"))).toEqual({ kind: "ok" });

    await expect(store.commit(commitFor(1, "Candidate", "Triaging", "k-create"))).rejects.toThrow();

    expect((await store.get(FINDING_ID))?.version).toBe(1);
    expect(await store.events(FINDING_ID)).toHaveLength(1);
  });
});
