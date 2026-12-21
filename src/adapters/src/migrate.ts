import { readFile, readdir } from "node:fs/promises";
import type pg from "pg";

// Advisory lock key that serialises concurrent migrate() calls.
const MIGRATION_LOCK_KEY = "7420111001";

export async function migrate(pool: pg.Pool): Promise<void> {
  const dir = new URL("../migrations/", import.meta.url);
  const files = (await readdir(dir)).filter((file) => file.endsWith(".sql")).sort();

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [MIGRATION_LOCK_KEY]);
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const applied = await client.query<{ id: string }>("SELECT id FROM schema_migrations");
    const done = new Set(applied.rows.map((row) => row.id));

    for (const file of files) {
      if (done.has(file)) {
        continue;
      }
      const sql = await readFile(new URL(file, dir), "utf8");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (id) VALUES ($1)", [file]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
