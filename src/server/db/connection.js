import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { getServerEnv } from "@/config/env";
import { logger } from "@/server/logging/logger";

// Kept on globalThis so dev hot reloads reuse one pool instead of leaking them.
const state = (globalThis.__database ??= { client: null });

/** The shared Prisma client. It connects on the first query and reconnects by itself. */
export function getDatabase() {
  state.client ??= createClient();
  return state.client;
}

function createClient() {
  const env = getServerEnv();
  const adapter = new PrismaPg(
    {
      connectionString: env.DATABASE_URL,
      // Assumes a few long-running Node servers with short queries. On serverless set
      // DATABASE_POOL_SIZE to 1-3, because every instance has its own pool.
      max: env.DATABASE_POOL_SIZE ?? 10,
      // Fail a request in seconds when the database cannot be reached.
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      // Above any expected query time; stops one bad query holding a connection for good.
      statement_timeout: 15_000,
    },
    {
      // An idle connection was lost, for example in a database restart. The pool replaces it.
      onPoolError: (error) => logger.warn("Database connection lost", { code: error.code }),
    },
  );
  return new PrismaClient({ adapter });
}

const RETRIES = 3;

/**
 * Runs `work(tx)` in a transaction, committing on return and rolling back on throw. After a
 * deadlock it runs again, so `work` must contain database operations only: no emails, payment
 * calls or other outside effects. Every query inside must use `tx`.
 */
export async function runInTransaction(work, { isolationLevel } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await getDatabase().$transaction(work, { maxWait: 5_000, timeout: 15_000, isolationLevel });
    } catch (error) {
      if (error.code !== "P2034" || attempt === RETRIES) throw error;
    }
  }
}

export async function pingDatabase() {
  await getDatabase().$queryRaw`SELECT 1`;
}

export async function disconnectFromDatabase() {
  const { client } = state;
  state.client = null;
  await client?.$disconnect();
}
