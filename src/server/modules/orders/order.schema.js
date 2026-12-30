import "server-only";
import { z } from "zod";
import { deliveryAddressSchema } from "@/server/modules/addresses";
import {
  emailSchema,
  idSchema,
  optionalTextSchema,
  pageSchema,
  phoneSchema,
  textSchema,
} from "@/server/http/fields";

/** Strict everywhere: a price, a total or a customer ID sent along is refused. */

const methodId = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/, "Choose a delivery method.");

export const quoteSchema = z
  .strictObject({
    country: z.string().regex(/^[A-Z]{2}$/, "Choose a country."),
    state: z.string().trim().max(100),
    addressId: idSchema,
    deliveryMethod: methodId,
  })
  .partial();

export const placeOrderSchema = z
  .strictObject({
    /** Made once per checkout by the browser. The same key always leads to the same order. */
    checkoutKey: idSchema,
    /** From the summary the customer agreed to. Not an amount: it only shows whether anything changed. */
    agreement: z.string().regex(/^[a-f\d]{64}$/, "Review your order again."),
    contact: z.strictObject({
      firstName: textSchema("Enter your first name.", 60),
      lastName: textSchema("Enter your last name.", 60),
      email: emailSchema,
      phone: phoneSchema,
    }),
    addressId: idSchema.optional(),
    address: deliveryAddressSchema.optional(),
    saveAddress: z.boolean().optional(),
    deliveryMethod: methodId,
  })
  .refine((input) => Boolean(input.addressId) !== Boolean(input.address), {
    path: ["address"],
    message: "Enter a delivery address.",
  });

export const findOrderSchema = z.strictObject({
  number: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^PSQ-[2-9A-HJ-NP-Z]{8}$/, "Enter the order number, such as PSQ-7K3M9XQD."),
  email: emailSchema,
});

const reason = textSchema("Say why.", 500);
export const cancelSchema = z.strictObject({ reason });
export const customerCancelSchema = z.strictObject({ reason: optionalTextSchema(500).default("") });
export const returnRequestSchema = z.strictObject({
  orderItemId: idSchema,
  quantity: z.int("Enter a whole number.").min(1, "Enter 1 or more.").max(100),
  reason,
});

/* Staff. */

const STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PROCESSING",
  "READY_FOR_SHIPMENT",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];
const day = z.iso.date("Use a date such as 2026-12-30.");

export const listOrdersSchema = z
  .strictObject({
    q: z.string().trim().max(100),
    status: z.enum(STATUSES),
    payment: z.enum(["UNPAID", "PENDING", "PAID", "REVERSED"]),
    stock: z.enum(["NONE", "HELD", "RESERVED", "SHORT", "RELEASED", "FULFILLED"]),
    refund: z.enum(["REQUIRED", "REFUNDED"]),
    attention: z.enum(["true"]),
    from: day,
    to: day,
    sort: z.enum(["newest", "oldest", "total"]),
    page: pageSchema,
  })
  .partial()
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ["to"],
    message: "The end is before the start.",
  });

/** One step of the order's way through the store. */
export const moveOrderSchema = z.strictObject({ to: z.enum(["PROCESSING", "READY_FOR_SHIPMENT"]) });
export const noteSchema = z.strictObject({ body: textSchema("Write a note first.", 2000, { lines: true }) });
export const resolveSchema = z.strictObject({ resolution: textSchema("Say what was done.", 500) });

export const listReturnsSchema = z
  .strictObject({ status: z.enum(["REQUESTED", "APPROVED", "REJECTED", "INSPECTED"]), page: pageSchema })
  .partial();
export const decideReturnSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("approve"), staffNote: optionalTextSchema(500).default("") }),
  z.strictObject({ action: z.literal("reject"), staffNote: textSchema("Say why.", 500) }),
  z.strictObject({
    action: z.literal("inspect"),
    inspection: z.enum(["RESELLABLE", "NOT_RESELLABLE"], "Say whether it can be sold again."),
    staffNote: optionalTextSchema(500).default(""),
  }),
]);
