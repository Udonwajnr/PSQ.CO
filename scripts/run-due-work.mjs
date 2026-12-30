/**
 * Finishes payments whose news never arrived, puts stock back on sale when nobody paid, cancels orders
 * that were not paid in time, asks couriers for news and sends the messages that are waiting.
 *
 *   npm run jobs:run      once. On a server, have the host's scheduler (cron) run this every 5 minutes.
 *   npm run jobs:watch    every minute until you stop it. For development only: nothing restarts it.
 */
import { setTimeout as sleep } from "node:timers/promises";
import { disconnectFromDatabase } from "@/server/db/connection";
import { sendDueNotifications } from "@/server/modules/notifications";
import { syncShipments } from "@/server/modules/orders";
import { runDueWork } from "@/server/modules/payments";

const watch = process.argv.includes("--watch");
let stopping = false;
process.once("SIGINT", () => {
  if (stopping || !watch) process.exit(130);
  stopping = true;
});

try {
  do {
    // One after the other: each can put messages in the outbox, which is emptied last. A part that
    // fails must not keep the others from running.
    const done = {};
    for (const [name, work] of [
      ["orders", runDueWork],
      ["parcelsAsked", syncShipments],
      ["messages", sendDueNotifications],
    ]) {
      done[name] = await work().catch((error) => {
        process.exitCode = 1;
        return `FAILED: ${error.message}`;
      });
    }
    process.stdout.write(`${new Date().toISOString()} ${JSON.stringify(done)}\n`);
    for (let second = 0; watch && !stopping && second < 60; second += 1) await sleep(1000);
  } while (watch && !stopping);
} finally {
  await disconnectFromDatabase();
}
