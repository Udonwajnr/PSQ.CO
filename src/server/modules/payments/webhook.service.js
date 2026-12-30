import "server-only";
import { createHash } from "node:crypto";
import { getServerEnv } from "@/config/env";
import { getDatabase } from "@/server/db/connection";
import { badRequest, serviceUnavailable, unauthenticated } from "@/server/errors/app-error";
import { paystackMode, verifySignature } from "@/server/integrations/paystack";
import { logger } from "@/server/logging/logger";
import { settle } from "./settle";

/** News about a transaction. A webhook only tells us to look: settle() asks Paystack what is true. */
const REFERENCE = {
  "charge.success": (data) => data.reference,
  "refund.processed": (data) => data.transaction_reference,
  "charge.dispute.resolve": (data) => data.transaction?.reference,
};

/**
 * Checks the signature, records the event once and returns. The work itself is passed to `defer`, so
 * Paystack gets its answer straight away. Work that is lost or fails is done again by runDueWork().
 */
export async function receiveWebhook({ rawBody, headers }, { defer }) {
  const env = getServerEnv();
  if (!paystackMode()) throw serviceUnavailable("Paystack isn’t set up yet.");
  const genuine = verifySignature({
    rawBody,
    headers,
    webhookSecret: env.PAYSTACK_WEBHOOK_SECRET,
    secretKey: env.PAYSTACK_SECRET_KEY,
  });
  if (!genuine) {
    logger.warn("Webhook refused: wrong or missing signature");
    throw unauthenticated("The signature is not valid.");
  }

  let body;
  try {
    body = JSON.parse(rawBody.toString("utf8"));
  } catch (cause) {
    throw badRequest("The body is not valid JSON.", { cause });
  }
  const event = typeof body?.event === "string" ? body.event.slice(0, 100) : "unknown";
  const said = REFERENCE[event]?.(body.data ?? {});
  const reference = typeof said === "string" ? said.slice(0, 200) : null;
  // A repeated delivery has the same body, so it gets the same key.
  const eventKey = createHash("sha256").update(rawBody).digest("hex");

  const [row] = await getDatabase().$queryRaw`
    INSERT INTO payment_webhooks (id, provider, "eventKey", event, reference)
    VALUES (gen_random_uuid(), 'paystack', ${eventKey}, ${event}, ${reference})
    ON CONFLICT ("eventKey") DO UPDATE SET deliveries = payment_webhooks.deliveries + 1
    RETURNING id, status::text, deliveries`;
  if (row.status === "RECEIVED" || row.status === "FAILED") defer(() => processWebhook(row.id));
  return { received: true };
}

/** Never throws: a failure is written down and tried again later. */
export async function processWebhook(id) {
  const database = getDatabase();
  const { reference } = await database.paymentWebhook.findUniqueOrThrow({ where: { id } });
  const finish = (status, error = null) =>
    database.paymentWebhook.update({ where: { id }, data: { status, error, processedAt: new Date() } });
  try {
    const known =
      reference && (await database.payment.findUnique({ where: { reference }, select: { id: true } }));
    if (!known) return await finish("IGNORED", reference ? "Unknown reference" : "Not an event we act on");
    await settle(reference);
    return await finish("PROCESSED");
  } catch (error) {
    logger.error("Webhook not processed", { webhookId: id, reference, error });
    return finish("FAILED", error.name).catch(() => null);
  }
}
