import "server-only";
import { z } from "zod";
import { PERMISSIONS, ROLES, STAFF_ROLES } from "@/server/auth/permissions";
import { emailSchema as email, phoneSchema, textSchema } from "@/server/http/fields";
import { PASSWORD_LENGTH } from "./auth.engine";

/* Every object is strict: a request that also sends `role` or `status` is refused, not trimmed. */

const { min, max } = PASSWORD_LENGTH;

const newPassword = z
  .string({ error: "Enter a password." })
  .min(min, `Use at least ${min} characters.`)
  .max(max, `Use at most ${max} characters.`);
/** For checking, not choosing: says nothing about the rules. */
const currentPassword = z
  .string({ error: "Enter your password." })
  .min(1, "Enter your password.")
  .max(max, "Enter your password.");
const firstName = textSchema("Enter your first name.", 60);
const lastName = textSchema("Enter your last name.", 60);
const token = z
  .string({ error: "This link is incomplete." })
  .regex(/^[\w-]{43}$/, "This link is incomplete.");
const permissions = z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length);

export const registerSchema = z.strictObject({ firstName, lastName, email, password: newPassword });
export const loginSchema = z.strictObject({ email, password: currentPassword });
export const passwordOnlySchema = z.strictObject({ password: currentPassword });
export const tokenOnlySchema = z.strictObject({ token });
export const changeEmailSchema = z.strictObject({ email, password: currentPassword });
/** Six digits from the app, or a backup code. People often type them with spaces. */
export const codeSchema = z.strictObject({
  code: z
    .string({ error: "Enter the code." })
    .transform((value) => value.replace(/\s/g, ""))
    .pipe(z.string().regex(/^(\d{6}|[\w-]{8,24})$/, "Enter the six digits, or a backup code.")),
});
export const emailOnlySchema = z.strictObject({ email });
export const verifyEmailSchema = z.strictObject({ token, password: currentPassword });
export const resetPasswordSchema = z.strictObject({ token, password: newPassword });
export const acceptInvitationSchema = z.strictObject({
  token,
  password: currentPassword,
  firstName: firstName.optional(),
  lastName: lastName.optional(),
});
export const tokenSchema = token;

export const updateProfileSchema = z
  .strictObject({ firstName, lastName, phone: phoneSchema.nullable() })
  .partial()
  .refine((input) => Object.keys(input).length > 0, "Send at least one field to change.");

export const inviteStaffSchema = z.strictObject({ email, role: z.enum(STAFF_ROLES), permissions });
export const updateStaffSchema = z
  .strictObject({
    /** CUSTOMER removes someone from the team and keeps their account. */
    role: z.enum(ROLES.filter((role) => role !== "OWNER")),
    permissions,
    status: z.enum(["active", "suspended"]),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, "Send at least one field to change.");

export const createOwnerSchema = z.strictObject({ firstName, lastName, email, password: newPassword });
