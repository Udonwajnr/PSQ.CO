import { execFileSync } from "node:child_process";
import pg from "pg";

/** Needs `npm run db:up`, or TEST_DATABASE_URL for a server where databases may be created. */
const server = process.env.TEST_DATABASE_URL || "postgresql://store:local-only@localhost:5435/postgres";
const TEMPLATE = "u3_commerce_test_template";

export const urlOf = (name) => Object.assign(new URL(server), { pathname: `/${name}` }).href;

async function run(...statements) {
  const client = new pg.Client({ connectionString: server });
  await client.connect();
  try {
    for (const statement of statements) await client.query(statement);
  } finally {
    await client.end();
  }
}

/** A fresh copy of the migrated template. Every name starts with u3_commerce_test_, never the real one. */
export const createTestDatabase = (name) =>
  run(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`, `CREATE DATABASE "${name}" TEMPLATE "${TEMPLATE}"`);
export const dropTestDatabase = (name) => run(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);

/** Once per run: applies the real migrations, so the tests also prove that those work. */
export async function setup() {
  await run(`DROP DATABASE IF EXISTS "${TEMPLATE}" WITH (FORCE)`, `CREATE DATABASE "${TEMPLATE}"`);
  execFileSync("node_modules/.bin/prisma", ["migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: urlOf(TEMPLATE) },
    stdio: "pipe",
  });
}
export const teardown = () => dropTestDatabase(TEMPLATE);
