import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export type AppDatabase = NodePgDatabase<typeof schema>;
export type AppTransaction = Parameters<Parameters<AppDatabase['transaction']>[0]>[0];

let poolInstance: Pool | null = null;
let dbInstance: AppDatabase | null = null;

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not configured. Copy backend/.env.example to backend/.env.');
  }
  return url;
}

export function getPool(): Pool {
  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: getDatabaseUrl(),
    });
  }
  return poolInstance;
}

export function getDb(): AppDatabase {
  if (!dbInstance) {
    dbInstance = drizzle(getPool(), { schema });
  }
  return dbInstance;
}

/**
 * Chạy callback trong 1 transaction và khóa bi quan hàng dining_sessions (`FOR UPDATE`)
 * theo CONTRACT.md Section 15 (luôn khóa session trước orders/order_items/payments/idempotency_keys).
 */
export async function withSessionLock<T>(
  sessionId: number,
  callback: (tx: AppTransaction, session: schema.DiningSessionRow | undefined) => Promise<T>,
): Promise<T> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(schema.diningSessions)
      .where(eq(schema.diningSessions.id, sessionId))
      .for('update');
    return callback(tx, session);
  });
}

export async function closeDb(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
    dbInstance = null;
  }
}

export { schema };
