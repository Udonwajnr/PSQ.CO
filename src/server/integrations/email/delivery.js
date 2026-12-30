import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createTransport } from "nodemailer";
import { getServerEnv } from "@/config/env";
import { serviceUnavailable } from "@/server/errors/app-error";
import { logger } from "@/server/logging/logger";

/** Where the development adapter leaves messages. Ignored by Git, because they contain working links. */
const OUTBOX = ".dev-mail";

const isLocal = (url) => ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);

let transport;
async function sendBySmtp({ to, subject, text, html, messageId, replyTo }) {
  const { SMTP_URL, EMAIL_FROM } = getServerEnv();
  transport ??= createTransport({
    url: SMTP_URL,
    // Never fall back to an unencrypted connection, except to a test server on this machine.
    requireTLS: SMTP_URL.startsWith("smtp://") && !isLocal(SMTP_URL),
    connectionTimeout: 10_000,
    socketTimeout: 20_000,
  });
  await transport.sendMail({ from: EMAIL_FROM, to, subject, text, html, messageId, replyTo });
}

/** DEVELOPMENT ONLY. Nothing is sent: the message is written to a file on this machine. */
async function saveToOutbox({ to, subject, text }) {
  await mkdir(OUTBOX, { recursive: true });
  const file = path.join(OUTBOX, `${Date.now()}-${randomUUID().slice(0, 8)}.txt`);
  await writeFile(file, `NOT SENT. Development copy.\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`, {
    mode: 0o600,
  });
  logger.info("Development email saved to a file, not sent", { file });
}

const adapter = () => {
  const env = getServerEnv();
  if (env.SMTP_URL) return { mode: "email", send: sendBySmtp };
  if (env.NODE_ENV !== "production") return { mode: "development", send: saveToOutbox };
  return null;
};

/** "email" when messages really leave, "development" when they are only saved to a file. */
export function deliveryMode() {
  const current = adapter();
  // Checked before looking anyone up, so the answer says nothing about who has an account.
  if (!current) throw serviceUnavailable("Email isn’t set up on this server yet, so this can’t be done.");
  return current.mode;
}

export const canSendEmail = () => adapter() !== null;

/** Throws when it fails, for callers that try again. Returns "email" or "development". */
export async function sendEmail(message) {
  const current = adapter();
  if (!current) throw new Error("No email adapter is configured.");
  await current.send(message);
  return current.mode;
}

/** A failure is logged and not shown: telling the visitor would reveal that the account exists. */
export async function deliver(message) {
  try {
    await sendEmail(message);
  } catch (error) {
    logger.error("Email was not sent", { kind: message.kind, reason: error.code ?? error.name });
  }
}
