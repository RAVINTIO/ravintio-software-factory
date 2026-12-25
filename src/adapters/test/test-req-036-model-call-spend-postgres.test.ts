// REGRESSION-CANDIDATE: covers PostgresModelCallStore spend sums and the started_at index from migration 0009, tagged for human review
// req-036: PostgresModelCallStore runs the spend contract. Runs only when DATABASE_URL is set.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { modelCallSpendContract } from "../../test-support/src/spend-contract.ts";
import { migrate, PostgresModelCallStore } from "../src/index.ts";

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
const suite = DATABASE_URL === undefined || DATABASE_URL === "" ? describe.skip : describe;

suite("req-036 postgres model call store spend", () => {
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

  it("req-036 migration 0009 creates the started_at index", async () => {
    const indexes = await pool.query<{ indexname: string }>(
      "SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'model_calls'",
    );
    expect(indexes.rows.map((row) => row.indexname)).toContain("model_calls_started_at");
  });

  modelCallSpendContract("PostgresModelCallStore", async () => {
    await pool.query("TRUNCATE model_calls");
    return { store: new PostgresModelCallStore(pool) };
  });
});
