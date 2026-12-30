import { z } from "zod";

/**
 * Server environment contract. Every server-side variable is declared here;
 * nothing else in src/ should read secrets from process.env directly.
 *
 * Parsing is lazy so `next build` works without runtime secrets. The server
 * itself fails fast: src/instrumentation.js calls getServerEnv() on boot.
 */
const optionalInt = (min, max) =>
  z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(min).max(max).optional());

const optionalText = (pattern, message) =>
  z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(pattern, message).optional());

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    DATABASE_URL: z
      .string({ error: "is required" })
      .regex(/^postgres(ql)?:\/\//, "must start with postgresql://"),
    DATABASE_POOL_SIZE: optionalInt(1, 200),
    /** Signs session cookies. Changing it signs everyone out. */
    AUTH_SECRET: z.string({ error: "is required" }).min(32, "must be at least 32 random characters"),
    /** How many proxies stand between the internet and this server. Decides which address is the visitor's. */
    TRUSTED_PROXY_HOPS: optionalInt(1, 10),
    SMTP_URL: optionalText(/^smtps?:\/\//, "must start with smtp:// or smtps://"),
    EMAIL_FROM: optionalText(/@/, "must contain an email address"),
    /** Paystack. Without the secret key, checkout works up to payment and then says it is not set up. */
    PAYSTACK_SECRET_KEY: optionalText(/^sk_(test|live)_\w+$/, "must start with sk_test_ or sk_live_"),
    /** Not needed for Paystack's own payment page, which is what we use. */
    PAYSTACK_PUBLIC_KEY: optionalText(/^pk_(test|live)_\w+$/, "must start with pk_test_ or pk_live_"),
    /** Signs webhooks. Without it only the older signature, made with the secret key, is accepted. */
    PAYSTACK_WEBHOOK_SECRET: optionalText(/^whsec_\S+$/, "must start with whsec_"),
    /** Where Paystack sends people back. Default: /payment/return on this site. */
    PAYSTACK_CALLBACK_URL: optionalText(/^https?:\/\/\S+$/, "must be a full web address"),
    /** Real money needs this second switch, so a live key pasted by mistake charges nobody. */
    PAYSTACK_LIVE: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["yes"]).optional()),
    /** The address of this site. Default: NEXT_PUBLIC_SITE_URL. */
    APPLICATION_URL: optionalText(/^https?:\/\/\S+$/, "must be a full web address"),
    CLOUDINARY_CLOUD_NAME: optionalText(/^[\w-]+$/, "must be the cloud name only, not a URL"),
  })
  .refine((env) => !env.SMTP_URL || env.EMAIL_FROM, {
    path: ["EMAIL_FROM"],
    message: "is required when SMTP_URL is set",
  })
  .refine((env) => !env.PAYSTACK_SECRET_KEY?.startsWith("sk_live_") || env.PAYSTACK_LIVE === "yes", {
    path: ["PAYSTACK_SECRET_KEY"],
    message: "is a live key. Use a test key, or set PAYSTACK_LIVE=yes to take real money",
  })
  .refine(
    (env) =>
      !env.PAYSTACK_SECRET_KEY ||
      !env.PAYSTACK_PUBLIC_KEY ||
      env.PAYSTACK_SECRET_KEY.slice(3, 7) === env.PAYSTACK_PUBLIC_KEY.slice(3, 7),
    { path: ["PAYSTACK_PUBLIC_KEY"], message: "and the secret key must both be test keys or both live" },
  );

export function parseServerEnv(source) {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    // Names and reasons only: never echo values, which may be secrets.
    const problems = result.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid server environment:\n${problems.join("\n")}\nSee .env.example.`);
  }
  return Object.freeze(result.data);
}

let cached;

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must not be called in the browser.");
  }
  cached ??= parseServerEnv(process.env);
  return cached;
}
