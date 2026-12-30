import { afterAll, beforeAll, expect, vi } from "vitest";
import { createTestDatabase, dropTestDatabase, urlOf } from "./test-databases";

// Always a database of its own, one per worker, so files can run side by side.
const DATABASE = `u3_commerce_test_${process.env.VITEST_POOL_ID}`;
vi.stubEnv("DATABASE_URL", urlOf(DATABASE));
vi.stubEnv("DATABASE_POOL_SIZE", "5");
vi.stubEnv("AUTH_SECRET", "integration-test-secret-0123456789abcdef");
vi.stubEnv("LOG_LEVEL", "error");

// The outbox is filled by every route, and emptied only where a test says so.
vi.doMock("@/server/http/notify", () => ({ notifySoon: () => {} }));

const { disconnectFromDatabase, getDatabase } = await import("@/server/db/connection");
beforeAll(() => createTestDatabase(DATABASE));
afterAll(async () => {
  await disconnectFromDatabase();
  await dropTestDatabase(DATABASE);
});

/** Direct access, for arranging and inspecting what no route offers. */
export const db = new Proxy({}, { get: (_target, name) => getDatabase()[name] });

export async function emptyDatabase() {
  const tables = await db.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(
    `TRUNCATE ${tables.map(({ tablename }) => `"${tablename}"`).join(", ")} RESTART IDENTITY CASCADE`,
  );
}

export const PASSWORD = "correct horse battery";

/** One browser: keeps cookies, and calls a Route Handler the way Next.js does. */
export function createClient({ ip = "203.0.113.1" } = {}) {
  const cookies = new Map();
  async function call(
    handler,
    { method = "GET", body, id, params = { id }, headers = {}, url = "http://test/" } = {},
  ) {
    const request = new Request(url, {
      method,
      headers: {
        "x-forwarded-for": ip,
        "user-agent": "Test browser",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(cookies.size > 0 ? { cookie: [...cookies].map((pair) => pair.join("=")).join("; ") } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const response = await handler(request, { params: Promise.resolve(params) });
    const setCookies = response.headers.getSetCookie();
    for (const line of setCookies) {
      const [pair] = line.split(";");
      const at = pair.indexOf("=");
      if (/max-age=0/i.test(line)) cookies.delete(pair.slice(0, at));
      else cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    const text = await response.text();
    return { status: response.status, headers: response.headers, setCookies, text, ...JSON.parse(text) };
  }
  return { call, cookies };
}

/** Creates a confirmed account directly, then signs in through the real route. */
export async function signInAs({ email, role = "CUSTOMER", permissions = [], ip }) {
  const { register } = await import("@/server/modules/identity");
  const login = await import("@/app/api/auth/login/route");
  if (!(await db.user.findUnique({ where: { email } }))) {
    await register({ firstName: "Test", lastName: "Person", email, password: PASSWORD }, new Headers(), {
      defer: () => {},
    });
    await db.session.deleteMany({ where: { user: { email } } }); // Registering signs in too.
  }
  const user = await db.user.update({
    where: { email },
    data: { role, permissions, emailVerified: true },
  });
  const client = createClient({ ip });
  const answer = await client.call(login.POST, { method: "POST", body: { email, password: PASSWORD } });
  expect(answer.error).toBeUndefined();
  return { ...client, id: user.id, email };
}
