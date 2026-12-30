import "server-only";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth/minimal";
import { twoFactor } from "better-auth/plugins/two-factor";
import { getServerEnv } from "@/config/env";
import { siteConfig } from "@/config/site";
import { getDatabase } from "@/server/db/connection";
import { logger } from "@/server/logging/logger";

/*
 * Better Auth does the cryptography: scrypt password hashing, signed cookies, session records.
 * Its own HTTP endpoints are deliberately not mounted. Some return session tokens to the browser,
 * and all would bypass our validation, rate limits and error format. Only this module calls it.
 */

export const PASSWORD_LENGTH = { min: 10, max: 128 };

const HOUR = 60 * 60;
/** Fixed from the moment of signing in; using the store does not extend it. */
const CUSTOMER_SESSION = 30 * 24 * HOUR;
const STAFF_SESSION = 12 * HOUR;

/** Only a store running on this machine may use cookies without Secure. */
const isLocalSite =
  new URL(siteConfig.url).protocol === "http:" && new URL(siteConfig.url).hostname === "localhost";

const internal = (field) => ({ required: false, input: false, ...field });

function createEngine(database) {
  return betterAuth({
    appName: siteConfig.name,
    baseURL: siteConfig.url,
    secret: getServerEnv().AUTH_SECRET,
    telemetry: { enabled: false },
    logger: {
      level: "error",
      // Names only: the library's own arguments can contain an email address.
      log: (_level, message, ...details) =>
        logger.error("Authentication library error", {
          reason: message,
          errors: details.filter((item) => item instanceof Error).map(({ name, code }) => ({ name, code })),
        }),
    },
    database: prismaAdapter(database, { provider: "postgresql", transaction: true }),
    user: {
      modelName: "user",
      additionalFields: {
        firstName: { type: "string", required: true },
        lastName: { type: "string", required: true },
        // `input: false`: a sign-up request that tries to set one of these is refused.
        phone: internal({ type: "string" }),
        role: internal({ type: "string", defaultValue: "CUSTOMER" }),
        permissions: internal({ type: "string[]", defaultValue: [] }),
        status: internal({ type: "string", defaultValue: "active" }),
        lastLoginAt: internal({ type: "date" }),
        passwordChangedAt: internal({ type: "date" }),
      },
    },
    account: { modelName: "account" },
    verification: { modelName: "oneTimeToken", storeIdentifier: "hashed" },
    session: {
      modelName: "session",
      expiresIn: CUSTOMER_SESSION,
      disableSessionRefresh: true,
      // No cookie cache: a revoked session must stop working at once.
      cookieCache: { enabled: false },
    },
    emailAndPassword: {
      enabled: true,
      // Registering needs no email service. A confirmed address is noted, but never required.
      requireEmailVerification: false,
      // register() signs in itself, so that sign-in follows one path.
      autoSignIn: false,
      minPasswordLength: PASSWORD_LENGTH.min,
      maxPasswordLength: PASSWORD_LENGTH.max,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        // The link proved who owns the inbox, so it also confirms the address.
        await database.user.update({
          where: { id: user.id },
          data: { emailVerified: true, passwordChangedAt: new Date() },
        });
        await database.oneTimeToken.deleteMany({
          where: { value: { in: [user.id, `verify-email:${user.id}`] } },
        });
      },
    },
    plugins: [
      twoFactor({
        issuer: siteConfig.name,
        twoFactorCookieMaxAge: 10 * 60,
        accountLockout: { maxFailedAttempts: 10, durationSeconds: 15 * 60 },
      }),
    ],
    advanced: {
      cookiePrefix: "store",
      useSecureCookies: !isLocalSite,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
      // Not kept: nothing in the store needs a history of where people sign in from.
      ipAddress: { disableIpTracking: true },
      // The schema gives every record its ID.
      database: { generateId: false },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const user = await database.user.findUnique({
              where: { id: session.userId },
              select: { role: true, status: true },
            });
            if (user?.status !== "active") return false;
            if (user.role === "CUSTOMER") return undefined;
            return { data: { ...session, expiresAt: new Date(Date.now() + STAFF_SESSION * 1000) } };
          },
          after: async (session) => {
            await database.user.update({
              where: { id: session.userId },
              data: { lastLoginAt: new Date() },
            });
          },
        },
      },
    },
  });
}

let current = { database: null, engine: null };

/** One engine per database client. */
export function getEngine() {
  const database = getDatabase();
  if (current.database !== database) current = { database, engine: createEngine(database) };
  return current.engine;
}
