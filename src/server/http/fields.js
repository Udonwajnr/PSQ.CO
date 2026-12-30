import "server-only";
import { z } from "zod";

/** Input fields that more than one module accepts. */

/** A UUID, as every record's ID is. */
export const idSchema = z.guid("This is not a valid ID.").toLowerCase();

/** `?page=2` */
export const pageSchema = z
  .string()
  .regex(/^[1-9]\d{0,3}$/, "Use a whole number.")
  .transform(Number);

export const pageQuerySchema = z.strictObject({ page: pageSchema }).partial();

// Line breaks and other control characters never belong in a one-line field.
const oneLine = /^[^\p{Cc}]*$/u;

const lines = /^[^\p{Cc}]*(?:\r?\n[^\p{Cc}]*)*$/u;

/** `lines: true` allows line breaks, for notes. */
export const textSchema = (message, max, { lines: many = false } = {}) =>
  z
    .string({ error: message })
    .trim()
    .min(1, message)
    .max(max, `Use at most ${max} characters.`)
    .regex(many ? lines : oneLine, many ? "Remove the special characters." : "Remove the line breaks.");

/** Text that may be left empty. */
export const optionalTextSchema = (max) => z.union([z.literal(""), textSchema("", max)]);

/** Kept as digits with an optional leading +, so the same number is always stored the same way. */
export const phoneSchema = z
  .string({ error: "Enter a phone number." })
  .trim()
  .regex(/^\+?[\d\s().-]+$/, "Use digits only, with the country code if you can.")
  .transform((value) => value.replace(/[^\d+]/g, ""))
  .pipe(z.string().regex(/^\+?\d{7,15}$/, "Enter a full phone number."));

/** Trimmed and lowercase, as accounts store it. */
export const emailSchema = z
  .string({ error: "Enter your email address." })
  .trim()
  .toLowerCase()
  .max(254, "This address is too long.")
  .pipe(z.email("Enter a full address, such as name@example.com."));
