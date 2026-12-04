import pg from 'pg';

const pools = new Map();

export function chatDatabase(env = process.env) {
  const url = env.CHAT_DATABASE_URL;
  if (!url) return null;
  if (!pools.has(url)) {
    const pool = new pg.Pool({
      connectionString: url, max: 3, connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 10_000, statement_timeout: 6_000, allowExitOnIdle: true,
    });
    pool.on('error', () => {});
    pools.set(url, pool);
  }
  return pools.get(url);
}

export async function transaction(db, run) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export class ChatError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
