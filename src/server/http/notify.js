import "server-only";
import { after } from "next/server";
import { logger } from "@/server/logging/logger";
import { sendDueNotifications } from "@/server/modules/notifications";

/** Sends what the request put in the outbox, after its answer. The scheduled job catches the rest. */
export const notifySoon = () =>
  after(() =>
    sendDueNotifications().catch((error) => logger.error("Outbox could not be emptied", { error })),
  );
