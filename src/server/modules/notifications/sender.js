import "server-only";
import { RETRY_AFTER_MINUTES, TOO_OLD_AFTER_HOURS } from "@/config/notifications";
import { getDatabase } from "@/server/db/connection";
import { plain } from "@/server/db/plain";
import { canSendEmail, sendEmail } from "@/server/integrations/email";
import { logger } from "@/server/logging/logger";
import { renderNotification } from "./templates";

/*
 * Takes messages out of the outbox and sends them. Runs right after a change, and again from the
 * scheduled job, which is what makes it reliable: a message that failed, or whose server stopped
 * half way, is still in the database.
 *
 * A message is claimed before it is sent, so two workers never send the same one. If a server dies
 * between the mail server's "accepted" and our note of it, the message is sent once more. That is the
 * smaller evil, and the unchanged Message-ID lets mail programs hide the copy.
 */
const CLAIMED_FOR = "2 minutes";
/** Due times are written by the server's clock and read by the database's, which can run a little behind. */
const CLOCK_SLACK = "2 seconds";

const claim = (limit) => getDatabase().$queryRaw`
  UPDATE notifications SET status = 'SENDING', attempts = attempts + 1,
    "lockedUntil" = now() + ${CLAIMED_FOR}::interval
  WHERE id IN (
    SELECT id FROM notifications
    WHERE (status = 'WAITING' OR status = 'SENDING') AND "nextAttemptAt" <= now() + ${CLOCK_SLACK}::interval
      AND (status = 'WAITING' OR "lockedUntil" < now())
    ORDER BY "createdAt", id LIMIT ${limit} FOR UPDATE SKIP LOCKED)
  RETURNING id, attempts`;

const expireOld = () => getDatabase().$executeRaw`
  UPDATE notifications SET status = 'EXPIRED', "lockedUntil" = NULL
  WHERE status = 'WAITING' AND "createdAt" < now() - ${`${TOO_OLD_AFTER_HOURS} hours`}::interval`;

/** Without a mail server nothing is claimed: messages wait, and are too old after a while. */
export async function sendDueNotifications({ limit = 25 } = {}) {
  const done = { sent: 0, failed: 0 };
  await expireOld();
  if (!canSendEmail()) return done;
  const claimed = await claim(limit);
  for (const { id, attempts } of claimed) done[(await sendOne(id, attempts)) ? "sent" : "failed"] += 1;
  return done;
}

async function sendOne(id, attempts) {
  const database = getDatabase();
  try {
    const record = await database.notification.findUniqueOrThrow({
      where: { id },
      include: { order: { include: { items: { orderBy: { position: "asc" } } } }, shipment: true },
    });
    const sentBy = await sendEmail(renderNotification(plain(record)));
    await database.$transaction([
      database.notification.update({
        where: { id },
        data: { status: "SENT", sentBy, sentAt: new Date(), lockedUntil: null },
      }),
      database.notificationTry.create({ data: { notificationId: id, ok: true } }),
    ]);
    return true;
  } catch (error) {
    // The mail server's text can repeat the address, so only its code is kept.
    const reason = String(error.responseCode ?? error.code ?? error.name).slice(0, 80);
    logger.error("Notification not sent", { notificationId: id, attempts, reason });
    const wait = RETRY_AFTER_MINUTES[attempts - 1];
    await database.$transaction([
      database.notification.update({
        where: { id },
        data: {
          status: wait === undefined ? "FAILED" : "WAITING",
          nextAttemptAt: new Date(Date.now() + (wait ?? 0) * 60 * 1000),
          lockedUntil: null,
        },
      }),
      database.notificationTry.create({ data: { notificationId: id, ok: false, error: reason } }),
    ]);
    return false;
  }
}
