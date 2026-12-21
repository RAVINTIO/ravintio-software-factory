import type pg from "pg";

export type TransactionOutcome<T> = {
  // true commits the transaction; false rolls it back and still returns value.
  commit: boolean;
  value: T;
};

// Runs fn inside BEGIN/COMMIT on a pooled client. A throw rolls back and
// rethrows the original error; the client is always released.
export async function withTransaction<T>(
  pool: pg.Pool,
  fn: (client: pg.PoolClient) => Promise<TransactionOutcome<T>>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const outcome = await fn(client);
    await client.query(outcome.commit ? "COMMIT" : "ROLLBACK");
    return outcome.value;
  } catch (error) {
    // A failing ROLLBACK must not mask the error that caused it.
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
