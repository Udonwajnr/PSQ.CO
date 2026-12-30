import "server-only";
import { createHmac } from "node:crypto";
import { getServerEnv } from "@/config/env";
import { getDatabase } from "@/server/db/connection";
import { tooManyRequests } from "@/server/errors/app-error";

const MINUTE = 60;

/**
 * Attempts allowed per window. `account` counts one person's email from one address, which stops
 * guessing without letting a stranger lock that person out. `everywhere` counts the same email from
 * all addresses, against guessing spread over many machines.
 */
const RULES = {
  login: { window: 15 * MINUTE, address: 60, account: 10, everywhere: 100 },
  register: { window: 60 * MINUTE, address: 20, account: 5 },
  // Each of these can send an email, so the inbox is what needs protecting.
  sendEmail: { window: 60 * MINUTE, address: 20, everywhere: 5 },
  // Typing the password again to change something. The subject is the account.
  password: { window: 15 * MINUTE, address: 60, everywhere: 10 },
  // Codes have their own limits too: five per sign-in, and a lock after ten wrong ones.
  code: { window: 15 * MINUTE, address: 40 },
  cart: { window: 15 * MINUTE, address: 600 },
  placeOrder: { window: 60 * MINUTE, address: 60, everywhere: 20 },
  // The subject is the order. Both of these call the payment provider.
  startPayment: { window: 60 * MINUTE, address: 60, everywhere: 15 },
  checkPayment: { window: 15 * MINUTE, address: 120, everywhere: 40 },
  // What a customer can ask staff to do with an order.
  orderRequest: { window: 60 * MINUTE, address: 60, everywhere: 10 },
  // Anyone can write these, so they are what a spammer would try. The first can send the store an email.
  contact: { window: 60 * MINUTE, address: 10, everywhere: 5 },
  newsletter: { window: 60 * MINUTE, address: 20 },
  upload: { window: 60 * MINUTE, everywhere: 30 },
  // Tokens are too long to guess. This limits the password checks behind them.
  useToken: { window: 15 * MINUTE, address: 30, everywhere: 10 },
};

/** The nearest trusted proxy adds the last entry; anything before that could be made up by the sender. */
export function clientAddress(headers) {
  const chain = (headers.get("x-forwarded-for") ?? "").split(",").map((part) => part.trim());
  return chain.at(-(getServerEnv().TRUSTED_PROXY_HOPS ?? 1)) || null;
}

async function count(key, max, window) {
  const now = Date.now() / 1000;
  const windowStart = Math.floor(now / window);
  // Keyed hash: the table holds no readable email or IP address.
  const id = createHmac("sha256", getServerEnv().AUTH_SECRET).update(`${key}|${windowStart}`).digest("hex");
  const endsAt = (windowStart + 1) * window;
  // One statement, so attempts that arrive together are all counted.
  const [row] = await getDatabase().$queryRaw`
    INSERT INTO rate_limits (key, count, "expiresAt") VALUES (${id}, 1, ${new Date(endsAt * 1000)})
    ON CONFLICT (key) DO UPDATE SET count = rate_limits.count + 1
    RETURNING count`;
  if (row.count > max) throw tooManyRequests(undefined, { retryAfter: Math.ceil(endsAt - now) });
}

/** Counts this attempt and throws a 429 when it is one too many. `subject` is an email or a token. */
export async function limitAttempts(headers, name, subject) {
  const { window, address, account, everywhere } = RULES[name];
  const ip = clientAddress(headers);
  if (ip && address) await count(`${name}|ip|${ip}`, address, window);
  if (subject && account) await count(`${name}|both|${ip}|${subject}`, account, window);
  if (subject && everywhere) await count(`${name}|subject|${subject}`, everywhere, window);
}

/** For `npm run db:cleanup`. */
export const deleteExpiredCounters = async () =>
  (await getDatabase().rateLimit.deleteMany({ where: { expiresAt: { lt: new Date() } } })).count;
