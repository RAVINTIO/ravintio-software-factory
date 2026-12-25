// REGRESSION-CANDIDATE: covers the PostgreSQL worker store running the shared contract against a migrated schema and migration 0007 creating its tables and checks, tagged for human review
// req-027: PostgresWorkerStore runs the shared contract. Runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Checkpoint, WorkerControlEvent } from "@ravintio/application";
import { workerStoreContract } from "@ravintio/test-support";
import { migrate, PostgresWorkerStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

const TABLES = ["worker_controls", "worker_control_events", "worker_checkpoints"];

const EVENT: WorkerControlEvent = {
  id: "event-1",
  workerId: "worker-1",
  command: "pause",
  from: "running",
  to: "paused",
  actorId: "operator-1",
  role: "human",
  reason: "maintenance",
  correlationId: "corr-1",
  occurredAt: "2026-01-01T00:00:00.000Z",
};

const CHECKPOINT: Checkpoint = {
  id: "checkpoint-1",
  workerId: "worker-1",
  step: { kind: "discovery", command: { catalogue: { version: "1", entries: [] } as never, correlationId: "corr-1" } },
  replayOf: null,
  correlationId: "corr-1",
  startedAt: "2026-01-01T00:00:00.000Z",
  finishedAt: null,
  status: "started",
  outcomeKind: null,
  errorType: null,
};

suite("req-027 postgres worker store", () => {
  let admin: pg.Pool;
  let pool: pg.Pool;
  let schema: string;

  const newSchemaName = (): string => `t_${Date.now()}_${randomBytes(4).toString("hex")}`;
  const truncate = () => pool.query(`TRUNCATE ${TABLES.join(", ")}`);

  beforeAll(async () => {
    schema = newSchemaName();
    admin = new Pool({ connectionString: DATABASE_URL });
    await admin.query(`CREATE SCHEMA "${schema}"`);
    pool = new Pool({
      connectionString: DATABASE_URL,
      max: 20,
      options: `-c search_path=${schema}`,
    });
    await migrate(pool);
  });

  afterAll(async () => {
    await pool?.end();
    await admin?.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin?.end();
  });

  describe("req-027 migration 0007", () => {
    beforeEach(async () => {
      await truncate();
    });

    it("req-027 migration 0007 creates the three worker tables", async () => {
      const tables = await pool.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()",
      );
      expect(tables.rows.map((row) => row.table_name)).toEqual(expect.arrayContaining(TABLES));
    });

    it("req-027 events and checkpoints carry a seq column", async () => {
      const columns = await pool.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.columns WHERE table_schema = current_schema() AND column_name = 'seq'",
      );
      expect(columns.rows.map((row) => row.table_name)).toEqual(
        expect.arrayContaining(["worker_control_events", "worker_checkpoints"]),
      );
    });

    it("req-027 the check constraints refuse an unknown state and write nothing", async () => {
      const store = new PostgresWorkerStore(pool);

      await expect(store.applyControl({ ...EVENT, to: "sleeping" as never }, 0)).rejects.toThrow(/check constraint/);

      await expect(store.getControl("worker-1")).resolves.toBeUndefined();
      await expect(store.controlEvents("worker-1")).resolves.toEqual([]);
    });

    it("req-027 the check constraints refuse an unknown command and an unknown checkpoint status", async () => {
      const store = new PostgresWorkerStore(pool);

      await expect(store.applyControl({ ...EVENT, command: "restart" as never }, 0)).rejects.toThrow(/check constraint/);
      await expect(store.startCheckpoint({ ...CHECKPOINT, status: "lost" as never })).rejects.toThrow(/check constraint/);
    });
  });

  workerStoreContract("PostgresWorkerStore", async () => {
    await truncate();
    return new PostgresWorkerStore(pool);
  });
});
