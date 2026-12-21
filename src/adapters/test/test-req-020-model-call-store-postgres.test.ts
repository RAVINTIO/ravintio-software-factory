// REGRESSION-CANDIDATE: covers the PostgreSQL model call store running the shared contract against a migrated schema and migration 0006 creating its table and index, tagged for human review
// req-020: PostgresModelCallStore runs the shared contract. Runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { modelCallStoreContract } from "@ravintio/test-support";
import { migrate, PostgresModelCallStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

suite("req-020 postgres model call store", () => {
  let admin: pg.Pool;
  let pool: pg.Pool;
  let schema: string;

  const newSchemaName = (): string => `t_${Date.now()}_${randomBytes(4).toString("hex")}`;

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

  it("req-020 migration 0006 creates the model_calls table and the correlation index", async () => {
    const tables = await pool.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()",
    );
    expect(tables.rows.map((row) => row.table_name)).toContain("model_calls");
    const indexes = await pool.query<{ indexname: string }>(
      "SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'model_calls'",
    );
    expect(indexes.rows.map((row) => row.indexname)).toContain("model_calls_correlation");
  });

  modelCallStoreContract("PostgresModelCallStore", async () => {
    await pool.query("TRUNCATE model_calls");
    return { store: new PostgresModelCallStore(pool) };
  });
});
