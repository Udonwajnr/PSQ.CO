import "server-only";
import { sentToCustomers } from "@/config/notifications";

/**
 * Writes a message in the outbox, in the transaction of the change it is about: if the change is
 * undone, so is the message, and nothing here can make the change fail later. Sending happens
 * elsewhere (sender.js). `key` names what happened; the same key is only ever queued once.
 */
export async function queueNotification(tx, { orderId, shipmentId = null, kind, key }) {
  if (!sentToCustomers.includes(kind)) return;
  await tx.notification.createMany({
    data: { orderId, shipmentId, kind, dedupeKey: `${kind}:${key}` },
    skipDuplicates: true,
  });
}
