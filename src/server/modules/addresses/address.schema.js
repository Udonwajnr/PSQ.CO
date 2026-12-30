import "server-only";
import { z } from "zod";
import { countryCodes } from "@/lib/countries";
import { optionalTextSchema as optional, phoneSchema, textSchema } from "@/server/http/fields";

const fields = z.strictObject({
  label: optional(40),
  recipientName: textSchema("Enter the name of the person receiving it.", 120),
  phone: phoneSchema,
  street: textSchema("Enter the street and house number.", 200),
  streetExtra: optional(200),
  city: textSchema("Enter the city or town.", 100),
  state: textSchema("Enter the state or region.", 100),
  postalCode: optional(20),
  country: z.enum(countryCodes, "Choose a country."),
  isDefault: z.boolean(),
});

export const createAddressSchema = fields.partial({
  label: true,
  streetExtra: true,
  postalCode: true,
  isDefault: true,
});
/** The address of one order: the same rules, without what only matters in an address book. */
export const deliveryAddressSchema = fields
  .omit({ label: true, isDefault: true })
  .extend({ streetExtra: optional(200).default(""), postalCode: optional(20).default("") });
export const updateAddressSchema = fields
  .partial()
  .refine((input) => Object.keys(input).length > 0, "Send at least one field to change.");
