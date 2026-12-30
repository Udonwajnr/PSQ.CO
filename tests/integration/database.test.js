import { expect, it } from "vitest";
import { db } from "./support";

const { disconnectFromDatabase, getDatabase, pingDatabase, runInTransaction } =
  await import("@/server/db/connection");
const { isDatabaseUnreachable, uniqueViolation } = await import("@/server/db/errors");

const counter = (key) => ({ key, count: 1, expiresAt: new Date() });

it("commits a transaction and returns its result", async () => {
  const result = await runInTransaction(async (tx) => {
    await tx.rateLimit.create({ data: counter("kept") });
    return "done";
  });
  expect(result).toBe("done");
  expect(await db.rateLimit.count({ where: { key: "kept" } })).toBe(1);
});

it("rolls everything back when the work throws", async () => {
  const work = runInTransaction(async (tx) => {
    await tx.rateLimit.create({ data: counter("discarded") });
    throw new Error("payment failed");
  });
  await expect(work).rejects.toThrow("payment failed");
  expect(await db.rateLimit.count({ where: { key: "discarded" } })).toBe(0);
});

it("runs the work again after a deadlock", async () => {
  await db.rateLimit.createMany({ data: [counter("a"), counter("b")] });
  const raise = (tx, key) => tx.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
  const pause = () => new Promise((resolve) => setTimeout(resolve, 100));
  const both = (first, second) =>
    runInTransaction(async (tx) => {
      await raise(tx, first);
      await pause();
      await raise(tx, second);
    });
  await Promise.all([both("a", "b"), both("b", "a")]);
  expect((await db.rateLimit.findUnique({ where: { key: "a" } })).count).toBe(3);
});

it("names what was not unique", async () => {
  await db.rateLimit.create({ data: counter("twice") });
  const error = await db.rateLimit.create({ data: counter("twice") }).catch((thrown) => thrown);
  expect(uniqueViolation(error)).toContain("key");
  expect(isDatabaseUnreachable(error)).toBe(false);
});

it("connects again after a disconnect, and recognises an unreachable server", async () => {
  const before = getDatabase();
  await disconnectFromDatabase();
  await expect(pingDatabase()).resolves.toBeUndefined();
  expect(getDatabase()).not.toBe(before);

  await disconnectFromDatabase();
  const { getServerEnv } = await import("@/config/env");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  expect(getServerEnv().DATABASE_URL).toContain("u3_commerce_test_");
  const down = new PrismaClient({
    adapter: new PrismaPg({ connectionString: "postgresql://x@127.0.0.1:9/x" }),
  });
  const error = await down.user.count().catch((thrown) => thrown);
  expect(isDatabaseUnreachable(error)).toBe(true);
});
