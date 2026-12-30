/**
 * Deletes expired sessions, links, invitations, visitors' carts and attempt counters. They are already refused, so
 * this only saves space. Run it daily with the host's scheduler:
 *
 *   npm run db:cleanup
 */
import { disconnectFromDatabase } from "@/server/db/connection";
import { deleteExpiredCarts } from "@/server/modules/cart";
import * as identity from "@/server/modules/identity";
import { deleteExpiredCounters } from "@/server/security/rate-limit";

try {
  const counts = await Promise.all([identity.deleteExpired(), deleteExpiredCarts(), deleteExpiredCounters()]);
  process.stdout.write(`Deleted ${counts.reduce((sum, count) => sum + count, 0)} expired records.\n`);
} finally {
  await disconnectFromDatabase();
}
